/* global process */
import Stripe from "stripe";
import { getPaidMemberCheckout, MemberCheckoutError } from "../lib/member-checkout.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(503).json({ error: "Membership verification is not configured." });
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2026-11-18.endive" });
    const checkout = await getPaidMemberCheckout(stripe, req.body?.sessionId);
    return res.status(200).json({
      email: checkout.email,
      fullName: checkout.fullName,
      plan: checkout.plan,
      next: checkout.next,
    });
  } catch (error) {
    console.error("Could not verify a paid member signup", error?.message || "Unknown error");
    const status = error instanceof MemberCheckoutError ? 400 : 502;
    return res.status(status).json({
      error: error instanceof MemberCheckoutError
        ? error.message
        : "Stripe could not verify the payment right now. Please try again.",
    });
  }
}
