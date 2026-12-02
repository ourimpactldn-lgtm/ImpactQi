/* global process */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

export const config = { api: { bodyParser: true } };

function getOrigin(req) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return host ? `${proto}://${host}` : process.env.SITE_URL || "https://www.impactqi.online";
}

async function getAuthenticatedUser(req) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return null;
  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY,
  );
  const { data, error } = await supabase.auth.getUser(authorization.slice(7));
  return error ? null : data.user;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return res.status(503).json({ error: "Stripe is not configured for this environment." });

  const user = await getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in before starting a subscription." });

  const plan = req.body?.plan;
  const priceId = plan === "annual"
    ? process.env.STRIPE_PRICE_ANNUAL_GBP
    : plan === "monthly"
      ? process.env.STRIPE_PRICE_MONTHLY_GBP
      : null;

  if (!priceId) return res.status(503).json({ error: "The selected Stripe plan is not configured." });

  const nextPath = typeof req.body?.next === "string" && req.body.next.startsWith("/") && !req.body.next.startsWith("//")
    ? req.body.next
    : "/members";
  const origin = getOrigin(req);
  const stripe = new Stripe(secretKey);
  const integrationSuffix = Array.from(randomBytes(8), (byte) => String.fromCharCode(97 + (byte % 26))).join("");

  try {
    const price = await stripe.prices.retrieve(priceId);
    const expectedInterval = plan === "annual" ? "year" : "month";
    if (
      !price.active ||
      price.currency !== "gbp" ||
      price.recurring?.interval !== expectedInterval ||
      price.recurring?.interval_count !== 1 ||
      typeof price.unit_amount !== "number"
    ) {
      return res.status(503).json({ error: "The selected membership plan is not configured correctly." });
    }

    const session = await stripe.checkout.sessions.create({
      ui_mode: "hosted_page",
      mode: "subscription",
      billing_address_collection: "auto",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: false },
      allow_promotion_codes: false,
      payment_method_collection: "always",
      submit_type: "auto",
      customer_email: user.email,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: { userId: user.id, next: nextPath, plan },
      subscription_data: { metadata: { userId: user.id, next: nextPath, plan } },
      success_url: `${origin}/members?checkout=success&next=${encodeURIComponent(nextPath)}`,
      cancel_url: `${origin}/members?checkout=cancelled&next=${encodeURIComponent(nextPath)}`,
      integration_identifier: `hosted_web_${integrationSuffix}`,
      origin_context: "web",
    });
    return res.status(200).json({ url: session.url });
  } catch {
    console.error("Could not create Stripe Checkout session");
    return res.status(500).json({ error: "Could not start Stripe Checkout. Please try again." });
  }
}
