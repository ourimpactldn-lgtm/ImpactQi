function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export class MemberCheckoutError extends Error {}

export async function getPaidMemberCheckout(stripe, sessionId) {
  if (typeof sessionId !== "string" || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    throw new MemberCheckoutError("A valid Checkout session is required.");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["subscription"],
  });
  const metadata = session.metadata || {};
  const email = normalizeEmail(session.customer_details?.email || session.customer_email);
  const expectedEmail = normalizeEmail(metadata.email);

  if (
    metadata.member_signup !== "true" ||
    session.mode !== "subscription" ||
    session.status !== "complete" ||
    !["paid", "no_payment_required"].includes(session.payment_status) ||
    !email ||
    email !== expectedEmail ||
    !metadata.fullName ||
    !["monthly", "annual"].includes(metadata.plan)
  ) {
    throw new MemberCheckoutError("This Checkout session is not a completed ImpactQi membership purchase.");
  }

  const subscription = typeof session.subscription === "string"
    ? await stripe.subscriptions.retrieve(session.subscription)
    : session.subscription;

  if (!subscription || !["active", "trialing"].includes(subscription.status)) {
    throw new MemberCheckoutError("The membership subscription is not active yet. Please wait a moment and try again.");
  }

  return {
    session,
    subscription,
    email,
    fullName: metadata.fullName,
    plan: metadata.plan,
    next: metadata.next,
  };
}

export function normalizeMemberEmail(email) {
  return normalizeEmail(email);
}
