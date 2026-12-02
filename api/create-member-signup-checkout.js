/* global process */
import { randomBytes } from "node:crypto";
import Stripe from "stripe";

function getOrigin(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (
    process.env.VERCEL_ENV !== "production" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)
  ) {
    const protocol = req.headers["x-forwarded-proto"] || "http";
    return `${protocol}://${host}`;
  }
  return process.env.SITE_URL || "https://www.impactqi.online";
}

function safeReturnPath(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/members";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const plan = req.body?.plan;
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Enter a valid name and email address to continue." });
  }
  if (plan !== "monthly" && plan !== "annual") {
    return res.status(400).json({ error: "Choose a valid membership plan." });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const priceId = plan === "annual"
    ? process.env.STRIPE_PRICE_ANNUAL_GBP
    : process.env.STRIPE_PRICE_MONTHLY_GBP;
  if (!secretKey || !priceId) {
    return res.status(503).json({ error: "The selected membership plan is not configured." });
  }

  const stripe = new Stripe(secretKey, { apiVersion: "2026-11-18.endive" });
  const next = safeReturnPath(req.body?.next);
  const origin = getOrigin(req);
  const suffix = Array.from(randomBytes(8), (byte) => String.fromCharCode(97 + (byte % 26))).join("");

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

    const metadata = {
      member_signup: "true",
      email,
      fullName,
      plan,
      next,
    };
    const session = await stripe.checkout.sessions.create({
      ui_mode: "hosted_page",
      mode: "subscription",
      billing_address_collection: "auto",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: false },
      allow_promotion_codes: false,
      payment_method_collection: "always",
      submit_type: "auto",
      customer_email: email,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata,
      subscription_data: { metadata },
      success_url: `${origin}/members?checkout=signup_success&session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`,
      cancel_url: `${origin}/members?checkout=signup_cancelled&next=${encodeURIComponent(next)}`,
      integration_identifier: `hosted_web_${suffix}`,
      origin_context: "web",
    });

    return res.status(200).json({ url: session.url });
  } catch (error) {
    console.error("Could not create paid member signup Checkout session", error?.message || "Unknown error");
    if (error?.statusCode === 403 || error?.type === "StripePermissionError") {
      return res.status(503).json({
        error: "Stripe Checkout is not enabled for this payment key. A Stripe admin must grant the key Checkout Sessions: Write permission, then you can try again.",
      });
    }
    return res.status(500).json({ error: "Could not start Stripe Checkout. Please try again." });
  }
}
