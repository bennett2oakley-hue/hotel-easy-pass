# Hotel Easy Pass Buyer Handoff

## Asset summary

Hotel Easy Pass is a mobile-first travel companion and hotel-operator PWA.

- Live demo: https://hotel-easy-pass.onrender.com/
- Traveler entry: https://hotel-easy-pass.onrender.com/
- Owner hub: https://hotel-easy-pass.onrender.com/owner.html
- Analytics dashboard: https://hotel-easy-pass.onrender.com/dashboard.html
- Source repository: https://github.com/bennett2oakley-hue/hotel-easy-pass
- Stack: vanilla HTML/CSS/JavaScript PWA with a small Node.js server
- Local checks: `npm ci`, then `npm test`

## Included

- Traveler trip companion, setup and dashboard
- Packing/checklist and trip-note workflows
- Budget/tip utilities and rewards tracking
- Emergency travel shortcuts and local recommendation links
- Room-condition/photo documentation workflow
- Hotel-owner hub, property profile and offer/inspection workflows
- Staff shifts and owner requests
- Direct booking links and manual iCalendar (.ics) import/export
- Browser-local analytics dashboard with JSON export
- Authenticated Supabase cloud sync for supported traveler and owner records
- Private Supabase Storage sync for room photos
- PWA assets, deployment configuration and automated tests

## Data and privacy behavior

The app keeps local browser copies for offline use. When a user signs in, supported traveler and owner records synchronize to the dedicated Hotel Easy Pass Supabase project under the signed-in account. Room photos are stored in browser IndexedDB and can be synchronized to the private `hep-private` bucket. Users must use the same account on each device. Product analytics remain browser-local; they are not currently sent to a remote analytics service.

The database uses row-level security intended to restrict each account to its own app data. A live authenticated two-device round-trip has not yet been completed as part of the documented QA. Buyers should perform that acceptance test before production use.

## Known limits to disclose

- No hosted universal booking engine or guaranteed real-time room availability.
- No live two-way integration with Cloudbeds, Mews, Oracle OPERA Cloud, SiteMinder or other PMS vendors; direct HTTPS links and manual .ics import/export are supported.
- No universal smart-lock integration or phone-based room unlocking.
- No physical-device camera permission/photo capture verification has been completed remotely.
- Stripe webhook entitlement fulfillment has automated simulated-signature coverage, but a real authenticated test-mode purchase has not been verified.
- Affiliate/partner links are not commission-generating until approved tracking links and partner accounts are configured.
- Nearby information and third-party links must be validated by the buyer before commercial use.

## Transfer checklist

1. Transfer repository ownership or provide a source archive at closing.
2. Transfer hosting only after both parties agree; recreate provider credentials under buyer ownership.
3. Transfer or recreate the dedicated Supabase project under buyer ownership, then rotate credentials.
4. Configure Stripe under buyer ownership and use test mode to verify checkout and webhook fulfillment.
5. Verify privacy and terms content for the buyer's intended geography and use case.
6. Test traveler and owner flows on mobile and desktop.
7. Test sign-in and authenticated sync using the same test account on two devices.
8. Test photo capture/storage permissions and local persistence on supported browsers.
9. Verify analytics export and clear-history controls.
10. Replace all demo/sample content before commercial launch.

## Acceptance checklist

- [ ] New visitor can enter a nickname and continue
- [ ] Traveler dashboard and primary navigation work
- [ ] Trip/checklist/notes features work and persist locally
- [ ] Sign-in and sign-out work
- [ ] Authenticated cloud sync round-trip works across two devices
- [ ] Owner hub loads and editable features behave as expected
- [ ] Analytics dashboard loads, renders empty state, and exports JSON
- [ ] Photo capture/documentation works on a supported physical device/browser
- [ ] Install prompt/manifest works where supported
- [ ] Stripe test checkout and webhook fulfillment work in test mode
- [ ] Run `npm ci && npm test`

## Sale representation

Market as a travel companion and hotel-operations PWA / early-stage software asset. Do not promise booking engine, live PMS or smart-lock integrations, phone unlocking, verified live payment processing, or completed cross-device acceptance testing.
