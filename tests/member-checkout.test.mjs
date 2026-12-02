import test from "node:test";
import assert from "node:assert/strict";
import { getPaidMemberCheckout } from "../api/lib/member-checkout.js";

function createStripeMock(session) {
  return {
    checkout: {
      sessions: {
        retrieve: async () => session,
      },
    },
    subscriptions: {
      retrieve: async () => ({ id: "sub_test", status: "active", current_period_end: 1_800_000_000 }),
    },
  };
}

function createPaidSession(overrides = {}) {
  return {
    id: "cs_test_checkout",
    mode: "subscription",
    status: "complete",
    payment_status: "paid",
    customer_email: "member@example.com",
    customer_details: { email: "member@example.com" },
    customer: "cus_test",
    subscription: {
      id: "sub_test",
      status: "active",
      current_period_end: 1_800_000_000,
      metadata: {},
    },
    metadata: {
      member_signup: "true",
      email: "member@example.com",
      fullName: "Example Member",
      plan: "monthly",
      next: "/members",
    },
    ...overrides,
  };
}

test("accepts a completed paid member signup and returns verified checkout details", async () => {
  const checkout = await getPaidMemberCheckout(createStripeMock(createPaidSession()), "cs_test_checkout");

  assert.equal(checkout.email, "member@example.com");
  assert.equal(checkout.fullName, "Example Member");
  assert.equal(checkout.plan, "monthly");
  assert.equal(checkout.subscription.id, "sub_test");
});

test("rejects Checkout sessions that have not completed payment", async () => {
  const stripe = createStripeMock(createPaidSession({ payment_status: "unpaid" }));

  await assert.rejects(
    getPaidMemberCheckout(stripe, "cs_test_checkout"),
    /not a completed ImpactQi membership purchase/i,
  );
});

test("rejects sessions not created by the member signup checkout flow", async () => {
  const session = createPaidSession({
    metadata: { ...createPaidSession().metadata, member_signup: "false" },
  });

  await assert.rejects(
    getPaidMemberCheckout(createStripeMock(session), "cs_test_checkout"),
    /not a completed ImpactQi membership purchase/i,
  );
});

test("rejects a Checkout session whose subscription is not active", async () => {
  const session = createPaidSession({
    subscription: { id: "sub_test", status: "incomplete", metadata: {} },
  });

  await assert.rejects(
    getPaidMemberCheckout(createStripeMock(session), "cs_test_checkout"),
    /subscription is not active yet/i,
  );
});
