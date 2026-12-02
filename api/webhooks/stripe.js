/* global process */
/* global Buffer */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export const config = { api: { bodyParser: false } };

async function rawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === "string") return Buffer.from(req.rawBody);
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") return Buffer.from(req.body);
  if (typeof req[Symbol.asyncIterator] !== "function") throw new Error("Raw webhook body is unavailable.");

  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += buffer.length;
    if (length > 1024 * 1024) throw new Error("Stripe webhook body exceeds the allowed size.");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey || !webhookSecret || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: "Stripe webhook is not configured." });
  }

  const signature = req.headers["stripe-signature"];
  let event;
  const stripe = new Stripe(secretKey);
  try {
    event = stripe.webhooks.constructEvent(await rawBody(req), signature, webhookSecret);
  } catch {
    return res.status(400).json({ error: "Invalid Stripe signature." });
  }

  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const userId = session.metadata?.userId || session.client_reference_id;
      if (userId) {
        const { error } = await supabase.from("member_profiles").update({
          stripe_customer_id: typeof session.customer === "string" ? session.customer : session.customer?.id,
          stripe_subscription_id: typeof session.subscription === "string" ? session.subscription : session.subscription?.id,
          subscription_status: session.payment_status === "paid" ? "active" : "inactive",
          subscription_plan: session.metadata?.plan || null,
          updated_at: new Date().toISOString(),
        }).eq("id", userId);
        if (error) throw error;
      }
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
      const metadata = subscription.metadata || {};
      const userId = metadata.userId;
      if (customerId) {
        let query = supabase.from("member_profiles").select("id").eq("stripe_customer_id", customerId).maybeSingle();
        const { data: profile, error: profileError } = await query;
        if (profileError) throw profileError;
        const resolvedUserId = userId || profile?.id;
        if (resolvedUserId) {
          const status = event.type === "customer.subscription.deleted"
            ? "cancelled"
            : subscription.status === "active" || subscription.status === "trialing"
              ? "active"
              : subscription.status === "past_due"
                ? "past_due"
                : "inactive";
          const { error } = await supabase.from("member_profiles").update({
            subscription_status: status,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscription.id,
            subscription_plan: metadata.plan || null,
            current_period_end: subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null,
            updated_at: new Date().toISOString(),
          }).eq("id", resolvedUserId);
          if (error) throw error;
        }
      }
    }

    if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const invoice = event.data.object;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (customerId) {
        const { data: profile, error: profileError } = await supabase
          .from("member_profiles")
          .select("id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        if (profileError) throw profileError;
        if (profile?.id) {
          const { error } = await supabase.from("member_profiles").update({
            subscription_status: event.type === "invoice.paid" ? "active" : "past_due",
            stripe_customer_id: customerId,
            updated_at: new Date().toISOString(),
          }).eq("id", profile.id);
          if (error) throw error;
        }
      }
    }

    const { error: eventError } = await supabase
      .from("stripe_webhook_events")
      .upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
    if (eventError) throw eventError;

    return res.status(200).json({ received: true });
  } catch {
    console.error("Could not apply Stripe webhook update");
    return res.status(500).json({ error: "Webhook update failed." });
  }
}
