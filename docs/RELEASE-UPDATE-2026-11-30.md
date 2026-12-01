# Hotel Easy Pass — release update (2026-11-30)

## Delivered in this update

- Added authenticated cloud sync for traveler and owner records using the existing Hotel Easy Pass Supabase project.
- Added the RLS-protected `public.app_user_data` table. Each signed-in account can read and modify only its own Hotel Easy Pass data.
- Added the private `hep-private` Storage bucket with per-user folder policies for traveler room photos.
- Added cloud synchronization for traveler trip/profile data, hotel details, rewards, notes, checklists, packing lists, owner property profiles, offers, inspection records, staff shifts, owner requests, and booking calendar data.
- Added room-photo upload/download synchronization between devices.
- Added an Owner Hub account sign-in/create-account card and visible sync status.
- Added direct booking URL storage and standard iCalendar (.ics) import/export.
- Added a camera permission test action that requests the browser camera on user action and releases the camera stream immediately.
- Added Android CAMERA permission and iOS camera/photo-library usage descriptions to the native Expo app configuration, plus same-host media permission handling in the WebView.
- Added an automated Stripe webhook fulfillment test that sends a correctly signed, simulated paid Checkout event and verifies the expected active lifetime entitlement upsert.

## Verification evidence

- Supabase project is `ACTIVE_HEALTHY`.
- `app_user_data` exists with four user-scoped RLS policies.
- Private `hep-private` Storage bucket exists.
- Supabase security advisor returned no findings after the sync schema was applied.
- GitHub test and validation workflows passed on commit `84e17f7cd723c6309f949e4abc24642ff078e7be`; the later webhook fulfillment test was added in commit `1f6abcead0ae2fa27818b24561ea63977b7ebb06` and its test workflow passed.
- Render deployment for the app update is tracked through automatic deploys from `main`.
- Public browser check confirmed the Owner Hub shows the account sync card, PMS/calendar section and camera test button; Traveler Pass loads successfully.

## Boundaries — do not overstate these

### Stripe
The webhook entitlement activation path has a simulated, correctly signed test. A real authenticated end-to-end purchase has **not** been completed. The only connected Stripe context available in this session is live mode, and the existing product is a real one-time charge. No live charge was created. A real authenticated test requires a Stripe test-mode secret, test price and test webhook secret configured in Render, or explicit authorization for a real $9.99 purchase. Never use a live purchase as a routine test.

### Cloud sync
The database, storage, RLS, front-end sync code, and UI are in place. A two-device authenticated account round-trip has **not** been performed in this session because no test account credentials or verified test-mode user session were available. Users must sign in to the same account on both devices; offline changes sync after reconnecting.

### PMS / booking systems
Direct HTTPS booking links and manual iCalendar (.ics) calendar import/export are supported. There is no single universal PMS API. Live two-way integrations with Cloudbeds, Mews, Oracle OPERA Cloud, SiteMinder, Little Hotelier, etc. require separate vendor credentials, property authorization, and sometimes partner approval. Those are not active connectors in this release.

### Camera permissions
The Owner Hub now has a user-initiated camera permission test and photo inputs configured with `accept="image/*"` and `capture="environment"`. The web page was inspected remotely, but an actual permission grant/photo capture on the user's physical Android phone cannot be performed remotely. That final device check must be completed on the phone.

### Phone-based room unlocking
Deferred intentionally as a purchaser extension. It requires a supported lock/access-control vendor, compatible property hardware, vendor SDK/API access, property authorization and security testing. No phone-unlock capability is claimed as currently working.


Native camera configuration was checked by the mobile CI workflow's Expo config/prebuild and TypeScript validation; this is not a substitute for a physical Android/iOS camera capture test.
