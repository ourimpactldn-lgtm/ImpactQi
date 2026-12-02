/* global process */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const PAGE_SIZE = 100;

function getSubscriptionPlan(subscription) {
  const metadataPlan = subscription.metadata?.plan;
  if (metadataPlan === "monthly" || metadataPlan === "annual") return metadataPlan;

  const intervals = subscription.items.data
    .map((item) => item.price.recurring?.interval)
    .filter(Boolean);

  if (intervals.includes("year")) return "annual";
  if (intervals.includes("month")) return "monthly";
  return null;
}

function getProfileStatus(subscription) {
  if (!subscription) return "inactive";
  if (
    (subscription.status === "active" || subscription.status === "trialing") &&
    (!subscription.current_period_end || subscription.current_period_end * 1000 > Date.now())
  ) {
    return "active";
  }
  if (subscription.status === "past_due") return "past_due";
  if (subscription.status === "canceled") return "cancelled";
  return "inactive";
}

function selectCurrentSubscription(subscriptions) {
  const priority = { active: 0, trialing: 0, past_due: 1, unpaid: 2, paused: 3 };
  return subscriptions.sort((left, right) => {
    const statusDifference = (priority[left.status] ?? 4) - (priority[right.status] ?? 4);
    return statusDifference || right.created - left.created;
  })[0] || null;
}

async function mailerLiteRequest(apiKey, method, path, body, allowNotFound = false) {
  const response = await fetch(`https://connect.mailerlite.com/api${path}`, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (allowNotFound && response.status === 404) return null;
  if (!response.ok) throw new Error(`MailerLite returned HTTP ${response.status}.`);
  return response.status === 204 ? null : response.json();
}

async function syncRenewalReminder(supabase, profile, isActive, config) {
  const { data: state, error: stateError } = await supabase
    .from("membership_reminder_sync")
    .select("mailerlite_subscriber_id,renewal_group_id,renewal_group_active")
    .eq("user_id", profile.id)
    .maybeSingle();
  if (stateError) throw stateError;

  let subscriberId = state?.mailerlite_subscriber_id;
  let activeGroupId = state?.renewal_group_active ? state.renewal_group_id : null;
  if (activeGroupId && (isActive || activeGroupId !== config.groupId)) {
    await mailerLiteRequest(
      config.apiKey,
      "DELETE",
      `/subscribers/${encodeURIComponent(subscriberId)}/groups/${encodeURIComponent(activeGroupId)}`,
      undefined,
      true,
    );
    activeGroupId = null;
  }

  let suppressed = false;
  if (!isActive && !activeGroupId) {
    if (!subscriberId) {
      const existing = await mailerLiteRequest(
        config.apiKey,
        "GET",
        `/subscribers/${encodeURIComponent(profile.email)}`,
        undefined,
        true,
      );
      if (existing?.data) {
        subscriberId = existing.data.id;
        if (existing.data.status === "active") {
          const alreadyInGroup = existing.data.groups?.some(
            (group) => String(group.id) === String(config.groupId),
          );
          if (!alreadyInGroup) {
            await mailerLiteRequest(
              config.apiKey,
              "POST",
              `/subscribers/${encodeURIComponent(subscriberId)}/groups/${encodeURIComponent(config.groupId)}`,
            );
          }
          activeGroupId = config.groupId;
        } else {
          suppressed = true;
        }
      } else {
        const payload = await mailerLiteRequest(config.apiKey, "POST", "/subscribers", {
          email: profile.email,
          groups: [config.groupId],
          status: "active",
        });
        subscriberId = payload?.data?.id;
        if (!subscriberId) throw new Error("MailerLite did not return a subscriber ID.");
        activeGroupId = config.groupId;
      }
    } else {
      const subscriber = await mailerLiteRequest(
        config.apiKey,
        "GET",
        `/subscribers/${encodeURIComponent(subscriberId)}`,
        undefined,
        true,
      );
      if (!subscriber?.data) {
        const payload = await mailerLiteRequest(config.apiKey, "POST", "/subscribers", {
          email: profile.email,
          groups: [config.groupId],
          status: "active",
        });
        subscriberId = payload?.data?.id;
        if (!subscriberId) throw new Error("MailerLite did not return a subscriber ID.");
        activeGroupId = config.groupId;
      } else if (subscriber.data.status === "active") {
        await mailerLiteRequest(
          config.apiKey,
          "POST",
          `/subscribers/${encodeURIComponent(subscriberId)}/groups/${encodeURIComponent(config.groupId)}`,
        );
        activeGroupId = config.groupId;
      } else {
        suppressed = true;
      }
    }
  }

  const { error: saveError } = await supabase
    .from("membership_reminder_sync")
    .upsert({
      user_id: profile.id,
      mailerlite_subscriber_id: subscriberId || null,
      renewal_group_id: activeGroupId || config.groupId,
      renewal_group_active: Boolean(activeGroupId),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
  if (saveError) throw saveError;
  return { suppressed };
}

async function listSubscriptions(stripe, customerId) {
  const subscriptions = [];
  let startingAfter;

  do {
    const page = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: PAGE_SIZE,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    subscriptions.push(...page.data);
    startingAfter = page.has_more ? page.data.at(-1)?.id : null;
    if (page.has_more && !startingAfter) throw new Error("Stripe returned an invalid subscription page.");
  } while (startingAfter);

  return subscriptions;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return res.status(503).json({ error: "Membership reconciliation is not configured." });
  if (req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secretKey || !supabaseUrl || !serviceRoleKey) {
    return res.status(503).json({ error: "Membership reconciliation is not configured." });
  }

  const stripe = new Stripe(secretKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const mailerLite = process.env.MAILERLITE_API_KEY && process.env.MAILERLITE_RENEWAL_GROUP_ID
    ? { apiKey: process.env.MAILERLITE_API_KEY, groupId: process.env.MAILERLITE_RENEWAL_GROUP_ID }
    : null;
  const result = {
    processed: 0,
    failed: 0,
    remindersSuppressed: 0,
    reminderSync: mailerLite ? "enabled" : "not_configured",
  };
  let offset = 0;

  try {
    while (true) {
      const { data: profiles, error: profileError } = await supabase
        .from("member_profiles")
        .select("id,email,stripe_customer_id")
        .not("stripe_customer_id", "is", null)
        .order("id")
        .range(offset, offset + PAGE_SIZE - 1);
      if (profileError) throw profileError;
      if (!profiles?.length) break;

      for (const profile of profiles) {
        try {
          const subscriptions = await listSubscriptions(stripe, profile.stripe_customer_id);
          const current = selectCurrentSubscription(subscriptions);
          const subscriptionStatus = getProfileStatus(current);
          const { error: updateError } = await supabase
            .from("member_profiles")
            .update({
              subscription_status: subscriptionStatus,
              stripe_subscription_id: current?.id || null,
              subscription_plan: current ? getSubscriptionPlan(current) : null,
              current_period_end: current?.current_period_end
                ? new Date(current.current_period_end * 1000).toISOString()
                : null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", profile.id);
          if (updateError) throw updateError;
          if (mailerLite) {
            const reminder = await syncRenewalReminder(supabase, profile, subscriptionStatus === "active", mailerLite);
            if (reminder.suppressed) result.remindersSuppressed += 1;
          }
          result.processed += 1;
        } catch (error) {
          result.failed += 1;
          console.error("Could not reconcile a member subscription", error?.message || "Unknown error");
        }
      }

      offset += profiles.length;
      if (profiles.length < PAGE_SIZE) break;
    }

    if (result.failed) {
      return res.status(500).json({ error: "Some membership records could not be reconciled.", ...result });
    }
    return res.status(200).json(result);
  } catch (error) {
    console.error("Membership reconciliation failed", error?.message || "Unknown error");
    return res.status(500).json({ error: "Membership reconciliation failed." });
  }
}
