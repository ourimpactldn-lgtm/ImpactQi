/* global process */
import Stripe from "stripe";

async function getPlan(stripe, priceId, expectedInterval) {
  if (!priceId) return null;

  const price = await stripe.prices.retrieve(priceId);
  if (
    !price.active ||
    price.currency !== "gbp" ||
    price.recurring?.interval !== expectedInterval ||
    price.recurring?.interval_count !== 1 ||
    typeof price.unit_amount !== "number"
  ) {
    return null;
  }

  return {
    price: new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(price.unit_amount / 100),
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const monthlyPriceId = process.env.STRIPE_PRICE_MONTHLY_GBP;
  const annualPriceId = process.env.STRIPE_PRICE_ANNUAL_GBP;
  if (!secretKey || (!monthlyPriceId && !annualPriceId)) {
    return res.status(200).json({ plans: {} });
  }

  const stripe = new Stripe(secretKey);
  const [monthly, annual] = await Promise.allSettled([
    getPlan(stripe, monthlyPriceId, "month"),
    getPlan(stripe, annualPriceId, "year"),
  ]);
  const monthlyPlan = monthly.status === "fulfilled" ? monthly.value : null;
  const annualPlan = annual.status === "fulfilled" ? annual.value : null;

  if (monthly.status === "rejected") console.error("Could not load monthly Stripe membership price", monthly.reason);
  if (annual.status === "rejected") console.error("Could not load annual Stripe membership price", annual.reason);

  return res.status(200).json({
    plans: { monthly: monthlyPlan, annual: annualPlan },
    errors: {
      monthly: monthly.status === "rejected" ? "Monthly membership pricing could not be loaded." : null,
      annual: annual.status === "rejected" ? "Annual membership pricing could not be loaded." : null,
    },
  });
}
