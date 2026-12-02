# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Members-only access

The Members page supports individual email/password sign-up, sign-in, and profile editing through the Supabase JavaScript client and Supabase Auth. Profile records are defined in `supabase/member_profiles.sql`; row-level security limits each account to its own profile.

1. Create a Supabase project and run `supabase/member_profiles.sql` and `supabase/membership_reminder_sync.sql` in its SQL Editor.
2. In Vercel Project Settings → Environment Variables, set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to the Supabase publishable/anon key. These are public client configuration values; do not use or expose the Supabase service-role key.
3. Add the same two values to an ignored `.env.local` file for local development. In Supabase Auth → URL Configuration, set the Site URL to `https://www.impactqi.online` and add these Redirect URLs:
   - `https://www.impactqi.online/members`
   - `http://localhost:5173/members` (local development only)

   Production sign-ups explicitly redirect confirmation to `https://www.impactqi.online/members?auth=confirmed`; local development uses the local origin. In Supabase Auth → Email Templates → Confirm signup, make the confirmation link use `{{ .ConfirmationURL }}` (not a hard-coded `localhost` URL or `{{ .SiteURL }}`). Supabase uses the requested redirect only when it is on the allowed Redirect URLs list.

Member profiles include the authenticated user ID, email, full name, organisation, short bio, website, and created/updated timestamps. Account passwords are managed by Supabase Auth and are never stored in the profile table. RLS is essential: keep it enabled and never grant public/anon access to profile rows.

### Stripe membership subscriptions

For an existing Supabase project, run `supabase/member_subscription_migration.sql` in the SQL Editor before deploying the membership changes; it adds the subscription columns and Stripe webhook event table idempotently. For a new project, `supabase/member_profiles.sql` includes the same schema. Configure separate Stripe Test and Live values in Vercel:

- `STRIPE_SECRET_KEY` or a restricted server-side key with Checkout, Billing and Customer Portal permissions
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` for client references if a publishable key is added later
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_MONTHLY_GBP`
- `STRIPE_PRICE_ANNUAL_GBP`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `CRON_SECRET` (server-only, used to authorize the daily membership reconciliation job)
- `MAILERLITE_API_KEY` (server-only; never use a `VITE_` prefix for this secret)
- `MAILERLITE_GROUP_ID` (newsletter group; group ID may temporarily fall back to `VITE_MAILERLITE_GROUP_ID`)
- `MAILERLITE_RENEWAL_GROUP_ID` (a separate MailerLite group connected to the membership-renewal automation)
- `STRIPE_PAYMENT_LINK_URL` is optional and should only be used as a final fallback; it cannot identify a Supabase member or pre-fill membership metadata

Never place a Stripe secret key, Supabase service-role key, webhook signing secret or live key in `.env.example`, `NEXT_PUBLIC_*`, React code or source control.

New member registration is payment-first: the visitor enters their name and email, chooses a monthly or annual plan, and completes Stripe Checkout before a Supabase Auth user or `member_profiles` row is created. After Checkout, the server verifies the completed session and active subscription; only then does the visitor set a password and create their account. If email confirmation is enabled, the checkout session ID is preserved in the confirmation redirect and the paid subscription is linked when they sign in after confirming. Existing members continue to sign in normally; an authenticated member without an active subscription can use the existing subscription prompt.

The Member Area loads and validates the displayed GBP amounts from the configured Stripe Price IDs through `/api/membership-plans`; choices remain unavailable if Stripe or either recurring price is missing or invalid. Unauthenticated new-member Checkout uses `/api/create-member-signup-checkout`, and the return is verified server-side by `/api/verify-member-signup-checkout`. `/api/complete-member-signup` checks the authenticated email against the paid Checkout session, links the Stripe customer/subscription, and only then creates the member profile. Subscription lifecycle state is subsequently synchronized by the signed `/api/webhooks/stripe` endpoint and the daily reconciliation job.

Vercel also runs `/api/cron/reconcile-memberships` daily at 04:00 UTC. The endpoint compares each linked member profile with Stripe subscriptions and updates the Supabase subscription status, plan, subscription ID, and paid-through date. It requires the sensitive `CRON_SECRET` environment variable. Stripe webhook events remain the immediate update path; this scheduled job is the reconciliation safety net.

Newsletter subscriptions are sent through the server-side `/api/newsletter` endpoint. Do not expose a MailerLite API key in `VITE_MAILERLITE_API_KEY`; create a server-only `MAILERLITE_API_KEY` variable instead. If the key was previously configured with the `VITE_` prefix, rotate it in MailerLite because it may have been included in a public browser bundle. Renewal reminders require a separate `MAILERLITE_RENEWAL_GROUP_ID` that triggers the dedicated automation. The reminder group integration must only be enabled after its automation is confirmed to repeat monthly and stop when a member becomes active again.

The reconciliation job keeps members with an active Stripe subscription out of the renewal group, adds inactive or past-due members to it, and records the MailerLite subscriber/group sync in the restricted `membership_reminder_sync` table. MailerLite subscribers who have unsubscribed or otherwise cannot receive email are not reactivated or added to the group; the job reports their count in `remindersSuppressed`.

To test locally:

1. Copy `.env.example` to `.env.local` and configure Supabase, Stripe Test-mode keys, Test-mode monthly/annual recurring Price IDs and the webhook signing secret.
2. Run `stripe login` once, then start the webhook listener: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.
3. Run the Vercel/Vite development environment with `vercel dev` or configure your local API forwarding on port 3000.
4. Copy the `whsec_...` value printed by `stripe listen` into `STRIPE_WEBHOOK_SECRET` for the local process.
5. On `/members`, choose Create an account, enter a name and email, select Monthly or Annual, and complete Checkout using Stripe test card `4242 4242 4242 4242`. Before successful payment, verify no Supabase Auth user or `member_profiles` row was created.
6. After returning from Checkout, set a password. If email confirmation is enabled, confirm the email and sign in; then verify the member profile has active subscription fields and gated content is available.

Stripe Tax is not enabled automatically. For UK and other jurisdictions, review registrations and set the appropriate Product tax code and automatic Tax configuration in Stripe before launch.

### Website terms and footer navigation

The shared footer links to Services, Contact, and `/terms-and-conditions` from the site pages; Services and Contact are not in the primary navigation. The terms page summarizes service proposals, checkout, subscriptions, consumer cancellation and refund handling. The page reflects official UK distance-selling and consumer-rights guidance:

- [Online and distance selling for businesses](https://www.gov.uk/online-and-distance-selling-for-businesses)
- [Online selling](https://www.gov.uk/online-and-distance-selling-for-businesses/online-selling)
- [Accepting returns and giving refunds](https://www.gov.uk/accepting-returns-and-giving-refunds)
- [Consumer rights](https://www.gov.uk/consumer-protection-rights)

## Quote requests and consultation booking

The consultation form is available at `/request-quote`. It asks only for a name and email up front; service-specific context and any optional details are saved to the existing `quote_requests` fields in Supabase when provided. Service links can preselect the service, including the direct training-consultation link at `/request-quote?service=AI%20Training`. After submission, visitors continue to `/book-consultation`, which embeds the ImpactQi Calendly event. The workflow uses the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables; never add a service-role key to the website.

1. Run `supabase/quote_requests.sql` in the Supabase SQL Editor. The migration creates the `quote_requests` table, the admin allowlist, and row-level security policies. Anonymous visitors can insert a new request only. They cannot read, change, or delete enquiries.
2. Create an account for each dashboard administrator using Supabase Auth. In the SQL Editor, add each administrator's Auth user UUID to `public.quote_admins`, for example: `insert into public.quote_admins (user_id) values ('<AUTH_USER_UUID>');`. Only users explicitly added to this table can access `/admin/quotes`; the client cannot grant itself access.
3. Ensure the Vercel environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` point to the same Supabase project where the migration was run. Copy `.env.example` to `.env.local` for local development and replace the placeholders with the same public values.
4. Configure the Supabase Auth site URL and redirect URLs for the deployed domain so administrator email/password sign-in can complete.
5. The booking page embeds `https://calendly.com/ourimpactldn/30min`, the existing public 30 Minute Meeting event, using Calendly's hosted inline-widget assets. Form submission and booking are sequential, but Calendly bookings are not currently synchronized back into Supabase. An administrator can update enquiry status in `/admin/quotes`; automatic booking updates would require a Calendly webhook integration.

The admin dashboard at `/admin/quotes` supports searching and filtering requests, updating their status, deleting requests, exporting the current filtered results to CSV, and viewing total, new, scheduled-consultation, and won-conversion KPIs. Status updates and destructive actions are enforced by Supabase RLS, not only by the dashboard interface.

Run `npm run typecheck` to validate the strict TypeScript quote service and database types, and `npm run build` to build the site.
