# Hotel Easy Pass

**Mobile-first hotel stay companion and hotel-operator PWA.**

Hotel Easy Pass is a Progressive Web App designed as a practical travel utility rather than an ad-heavy hotel search portal. It runs in a browser and can be installed on supported devices.

## Live demo and buyer handoff

- Live demo: https://hotel-easy-pass.onrender.com/
- Owner hub: https://hotel-easy-pass.onrender.com/owner.html
- Local analytics dashboard: https://hotel-easy-pass.onrender.com/dashboard.html
- Source repository: https://github.com/bennett2oakley-hue/hotel-easy-pass
- Buyer transfer and acceptance checklist: [BUYER_HANDOFF.md](BUYER_HANDOFF.md)

## Product

### Traveler experience
- Hotel stay dashboard and trip profile
- Nearby food, gas, groceries and attractions links
- Trip budget and tip tools
- Rewards tracking, notes and checklists
- Packing checklist and trip sharing
- Emergency travel shortcuts
- Room photo check-in/check-out documentation
- Installable PWA experience

### Hotel-owner experience
- Property and contact setup
- Promotion and offer drafts
- Direct booking link support
- Guest perks and local recommendations
- Room-condition inspection workflow
- Staff shift and owner-request records
- Product analytics dashboard
- PMS calendar support through manual iCalendar (.ics) import/export

## Data, privacy and sync

- Traveler and owner records are stored locally in the browser for offline use.
- When a user signs in, the app syncs supported traveler and owner records to the dedicated Hotel Easy Pass Supabase project using account-scoped row-level security.
- Room photos are stored locally in IndexedDB and can sync to the private `hep-private` Supabase Storage bucket for the signed-in account.
- Users must sign in to the same account on each device to use cross-device sync.
- Browser-local product analytics are stored under `hep_events`, capped at the latest 100 events; the dashboard provides counts, recent activity and JSON export. No third-party analytics SDK or remote event collector is included.
- A cloud-sync status indicator reports the current sync state. The authenticated two-device round-trip still requires live acceptance testing.

## Technical architecture

- Vanilla HTML, CSS and JavaScript PWA
- Progressive Web App manifest and service worker
- Browser-local persistence with authenticated Supabase sync
- Supabase Auth, user-scoped `app_user_data` table and private room-photo Storage bucket
- Node.js server for static hosting, health/config endpoints and Stripe Checkout/webhook routes
- Stripe one-time unlock entitlement records in a dedicated table
- No framework build step for the web app

## Quality and delivery

- Automated smoke and integration tests: `npm test`
- GitHub Actions CI and validation workflows
- Locked npm dependency metadata
- Optional manual GitHub Pages deployment workflow (Render remains the primary live demo)
- Vercel-compatible configuration
- Netlify configuration
- Nginx/Docker deployment option
- Automated clean sale-package workflow

## Stripe one-time unlock

Hotel Easy Pass includes Stripe Checkout in one-time payment mode to unlock the Traveler Pass for a signed-in account. The webhook verifies Stripe's signature and records a lifetime entitlement in the dedicated Hotel Easy Pass Supabase project. This is separate from every other app's billing and customer records.

### Database and account setup

1. Use the existing dedicated Hotel Easy Pass Supabase project. Do not create another project or upgrade the organization.
2. Set the private environment variables shown in `.env.example` on the Render service. The browser receives only the Supabase URL and publishable key from `/api/config`.
3. Run the SQL scripts in `supabase/` in that dedicated project as documented in the buyer handoff.
4. Keep the Supabase service-role key only in Render's private environment settings. Never expose it to browser code or commit it.

### Stripe test-mode setup

1. In Stripe test mode, create one Hotel Easy Pass product and a one-time price for the Traveler Pass unlock.
2. Set that Price ID as `STRIPE_PRICE_UNLOCK`.
3. Set the test Secret Key as `STRIPE_SECRET_KEY`.
4. Register `https://hotel-easy-pass.onrender.com/api/stripe/webhook` and subscribe to `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
5. Set the endpoint signing secret as `STRIPE_WEBHOOK_SECRET`.
6. Set `SUPABASE_SERVICE_ROLE_KEY` only in Render's private environment settings.
7. Run a test payment with a test account and confirm the matching entitlement becomes active.

The webhook entitlement path has automated simulated-signature coverage. A real authenticated test-mode purchase has not yet been verified. Do not use a live charge as a routine test; real Stripe transactions incur fees.

## Local development

The web app itself has no required framework build step. For automated checks:

```bash
npm ci
npm test
```

## Current product boundaries

The current package does not include a hosted booking engine, universal hotel/PMS integration, universal smart-lock integration, or guaranteed real-time booking availability. Direct HTTPS booking links and manual .ics import/export are supported; vendor integrations require separate credentials and property authorization. Phone-based room unlocking is not implemented. Cloud sync is implemented in code and protected by account-scoped RLS, but authenticated two-device round-trip testing remains outstanding. Actual camera permission/photo capture must be checked on a physical device.

## Included package

The project can be distributed as a clean ZIP through the included GitHub Actions packaging workflow. The package excludes Git metadata and development-only clutter. Review [BUYER_HANDOFF.md](BUYER_HANDOFF.md) before representing the asset to a buyer.
