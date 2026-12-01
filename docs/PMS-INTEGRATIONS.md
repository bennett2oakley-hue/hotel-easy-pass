# Hotel Easy Pass — booking and PMS integration status

## Working now
- A property can save an HTTPS direct-booking URL in the Owner Hub.
- Owners can manually import a PMS/calendar export in standard iCalendar (.ics) format.
- Imported reservation events can be exported as an .ics calendar file.
- The booking URL and imported calendar events are included in authenticated cross-device account sync.

## Important integration boundary
There is no single universal hotel PMS API. Cloudbeds, Mews, Oracle OPERA Cloud, SiteMinder, Little Hotelier and other systems each have separate APIs, partner approval requirements, authentication, data models and commercial terms. A hotel owner must authorize access to their property account, and some vendors require a certified integration partner. Hotel Easy Pass does not currently have vendor API credentials or partner approvals for these systems.

Accordingly, the current release supports universal calendar file exchange and direct booking links, not live two-way PMS synchronization, inventory/rate management, reservation creation, cancellation, or guest folio updates. Do not market these vendor connections as active until each adapter has been authorized, implemented, and tested against a vendor sandbox and production property account.

## Extension design
Add each vendor as a server-side adapter. Keep vendor secrets in server environment variables, never in browser storage. Each adapter must implement property authorization, reservation read/write, webhook verification, idempotency, rate-limit handling, retries, and vendor-specific mapping. Build and test each connector independently.

## Keyless entry
Phone-based room unlocking is intentionally deferred for the purchaser. It requires a specific lock/access-control vendor, compatible hotel property hardware, vendor SDK/API credentials, property authorization, identity verification, credential issuance/revocation, audit logs, and security testing. No lock-control code or claim of working keyless entry is included in this release.
