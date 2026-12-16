/* global process */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { getPaidMemberCheckout, MemberCheckoutError, normalizeMemberEmail } from "../lib/member-checkout.js";

async function getAuthenticatedUser(req) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return null;
  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
  const { data, error } = await supabase.auth.getUser(authorization.slice(7));
  return error ? null : data.user;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const user = await getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: "Sign in to finish creating your member account." });

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secretKey || !supabaseUrl || !serviceRoleKey) {
    return res.status(503).json({ error: "Paid member account setup is not configured." });
  }

  try {
    const stripe = new Stripe(secretKey, { apiVersion: "2026-11-18.endive" });
    const checkout = await getPaidMemberCheckout(stripe, req.body?.sessionId);
    if (normalizeMemberEmail(user.email) !== checkout.email) {
      return res.status(403).json({ error: "Sign in with the email address used for this membership payment." });
    }

    const customerId = typeof checkout.session.customer === "string"
      ? checkout.session.customer
      : checkout.session.customer?.id;
    if (!customerId) throw new Error("Stripe did not provide a membership customer.");

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: existingProfile, error: existingError } = await supabase
      .from("member_profiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existingProfile?.stripe_customer_id && existingProfile.stripe_customer_id !== customerId) {
      return res.status(409).json({ error: "This account is already linked to a different Stripe customer. Please contact ImpactQi for help." });
    }

    await stripe.subscriptions.update(checkout.subscription.id, {
      metadata: {
        ...checkout.subscription.metadata,
        userId: user.id,
        plan: checkout.plan,
      },
    });

    const { error: saveError } = await supabase
      .from("member_profiles")
      .upsert({
        id: user.id,
        email: user.email,
        full_name: checkout.fullName,
        stripe_customer_id: customerId,
        stripe_subscription_id: checkout.subscription.id,
        subscription_status: "active",
        subscription_plan: checkout.plan,
        current_period_end: checkout.subscription.current_period_end
          ? new Date(checkout.subscription.current_period_end * 1000).toISOString()
          : null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
    if (saveError) throw saveError;

    return res.status(200).json({ success: true, next: checkout.next });
  } catch (error) {
    console.error("Could not complete paid member signup", error?.message || "Unknown error");
    return res.status(error instanceof MemberCheckoutError ? 400 : 500).json({
      error: error instanceof MemberCheckoutError
        ? error.message
        : "Could not finish setting up the member account. Please try again.",
    });
  }
}
