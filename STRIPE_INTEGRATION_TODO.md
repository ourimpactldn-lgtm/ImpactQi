# Stripe Checkout integration

## Values to Replace

The Checkout Session calls use the configured GBP membership Price IDs and production return URLs; no Checkout-call placeholders remain.

Before retrying a live Checkout, update the restricted key configured as `STRIPE_SECRET_KEY` in Vercel:

- Grant **Checkout Sessions: Write** (`checkout_session_write`) to the key.
- Keep the existing least-privilege permissions. Do not expose or paste the key into source control or chat.

## Configured Parameters

Checkout Studio hosted-page settings are present in both membership Checkout routes:

- [api/create-member-signup-checkout.js](./api/create-member-signup-checkout.js)
- [api/create-checkout-session.js](./api/create-checkout-session.js)

| Parameter | Value |
|---|---|
| `ui_mode` | `hosted_page` |
| `mode` | `subscription` |
| `billing_address_collection` | `auto` |
| `phone_number_collection` | `{ enabled: false }` |
| `automatic_tax` | `{ enabled: false }` |
| `allow_promotion_codes` | `false` |
| `payment_method_collection` | `always` |
| `submit_type` | `auto` |
| `integration_identifier` | `hosted_web_` plus an 8-letter random suffix |
| `origin_context` | `web` |

The routes retain their configured Price IDs, metadata, and membership success/cancel URLs.

## Setup and testing

- Production environment variables are managed in Vercel. Keep Stripe secret keys, webhook signing secrets, and Supabase service-role keys server-side.
- Use a separate Stripe Sandbox and Preview configuration for no-charge testing. Do not use the production live key for test checkouts.
- Test monthly and annual Checkout, cancellation, successful subscription confirmation, and webhook subscription updates before launch.
- Use Stripe’s test payment methods from the [Stripe testing documentation](https://docs.stripe.com/testing).
- Subscription status must continue to be synchronized by the signed webhook endpoint at [api/webhooks/stripe.js](./api/webhooks/stripe.js).
