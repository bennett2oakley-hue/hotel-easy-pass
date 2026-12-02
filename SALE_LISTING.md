# Hotel Easy Pass | Sale Listing

## Listing Title
**Hotel Easy Pass | Adaptive Travel + Hotel Operations Platform | Web + Mobile Source**

## Quick-sale asking price
**$4,900 USD — reasonable offers welcome.**

This is a competitively priced, pre-revenue software-asset sale. The asking price covers the combined traveler and hotel-owner/operator product foundation, source code, deployment configuration and buyer handoff materials.

## What It Is
Hotel Easy Pass is a mobile-first travel companion and hotel-operator PWA designed around one core idea:

> **Don't make the traveler navigate the app. Make Hotel Easy Pass navigate the trip.**

The traveler experience provides guided trip setup and utilities. The owner side provides a separate workspace for property, guest-offer and room-condition workflows.

## What the Buyer Receives
- Traveler trip companion and guided trip setup
- Trip-purpose options for Business, Emergency, Leisure and Family
- Trip notes, packing/checklist, budget and tip utilities
- Nearby food, gas, groceries and attraction discovery links
- Emergency travel shortcuts
- Room check-in/check-out photo documentation
- Rewards tracking and trip sharing
- Hotel owner/operator workspace
- Property/contact setup and guest-offer drafts
- Direct booking-link support
- Room-condition inspection workflow
- Browser-local product analytics dashboard with JSON export
- Installable Progressive Web App assets
- Complete source repository and deployment configuration
- Automated smoke-test and CI workflow
- Buyer handoff documentation

## Traveler Experience
The traveler is guided through setup rather than dropped into a generic dashboard. The current flow supports a preferred name, destination, trip purpose, traveler count, stay length, hotel/rental/flight status, trip needs and experience preferences.

External links, nearby information and partner offers should be validated by the buyer before commercial use.

## Hotel Owner Experience
The owner workspace includes property and contact setup, promotion/offer drafts, direct booking link support, guest perks and local recommendations, room-condition documentation and browser-local product analytics. Browser speech recognition depends on device and browser support.

## Monetization Opportunities
A buyer can build revenue through hotel partner programs, affiliate travel offers, sponsored local offers, hotel/operator subscriptions, B2B licensing, premium traveler features, booking/payment integrations, loyalty partnerships and add-on operational products. These are opportunities, not current revenue streams.

## Technical Snapshot
- Vanilla HTML, CSS and JavaScript
- Progressive Web App manifest and service worker
- Browser-local persistence with authenticated Supabase cloud sync for supported traveler and owner records
- IndexedDB room-photo storage with private Supabase Storage sync when signed in
- Browser-local product analytics
- GitHub Actions CI and automated packaging
- Web deployment configuration
- Render deployment

## Live Demo and Source
- Live application: https://hotel-easy-pass.onrender.com
- Traveler entry: https://hotel-easy-pass.onrender.com/
- Owner hub: https://hotel-easy-pass.onrender.com/owner.html
- Analytics dashboard: https://hotel-easy-pass.onrender.com/dashboard.html
- Repository: https://github.com/bennett2oakley-hue/hotel-easy-pass

## Quality evidence — 2026-12-02

The latest GitHub Actions test workflow passed **18 tests with 0 failures**; validation and sale-package workflows also passed on the same source revision: [tests](https://github.com/bennett2oakley-hue/hotel-easy-pass/actions/runs/46806218651), [validation](https://github.com/bennett2oakley-hue/hotel-easy-pass/actions/runs/46806218614), and [package](https://github.com/bennett2oakley-hue/hotel-easy-pass/actions/runs/46806218699). The test suite covers the new browser-storage recovery, server health/static response headers, malformed URL handling, and existing billing/webhook checks. Automated CI does not replace physical-device, live authenticated sync, or real payment acceptance tests.

A read-only browser audit loaded the traveler entry, traveler flow, owner hub, and analytics dashboard on the public Render demo without observed browser console/runtime errors. This did not verify live database persistence, payment processing, real hotel bookings, or provider integrations. Physical-device camera/photo permission checks remain a buyer acceptance item. See [current QA evidence](docs/CURRENT_QA_EVIDENCE.md) for scope and limitations.

## Business Status and Important Disclosures
Hotel Easy Pass is a **pre-revenue software asset / working PWA**, not an established revenue-generating business. No verified revenue, customers, profit, traffic, retention, hotel partnerships or recurring subscription revenue are included in this sale.

The current package does not include a hosted universal booking engine, universal PMS integrations, universal smart-lock integrations, phone-based room unlocking, published native apps under the seller's developer accounts or a fully implemented AI research/backend service. Stripe webhook entitlement fulfillment has automated simulated-signature coverage, but a real authenticated test-mode purchase has not been verified. Physical-device camera permission/photo capture and authenticated two-device sync acceptance tests remain outstanding. Supported traveler and owner records can sync through the dedicated Supabase project when users sign in; a live authenticated two-device round-trip remains outstanding and should be verified by the buyer. These are expansion opportunities for the buyer.

## Buyer Opportunity
The platform can be expanded with PMS integrations, booking/payment infrastructure, smart-lock integrations, cloud photo storage, team access, hotel partnerships, affiliate programs, subscription/B2B licensing, native app publishing and AI research/recommendation services.

## Transfer
The buyer receives the agreed software source and technical handoff materials. Hosting and deployment should be recreated or transferred under buyer-owned accounts at closing. Personal credentials, unrelated accounts and personal data are excluded.

## Sale Position
**Asking price: $4,900 USD.** Reasonable offers welcome for a straightforward asset transfer. The asking price is intended to attract serious buyer interest for the current working product foundation, not to imply revenue or a verified business valuation.
