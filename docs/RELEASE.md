# Release checklist

## P0 — Google verification (approved 2026-12-29)
- [x] Owner reports the prior checklist and replacement submission complete. Google confirmed receipt. See ROADMAP.md for status.
- [x] Google approved the OAuth verification request on 2026-12-29, after the privacy-policy follow-up.
- [x] Owner confirmed on 2026-12-30 that the unverified-app warning is gone. Keep the existing Calendar scopes and read-only Review.
- [x] Owner confirmed in Data Access that the app's data access is verified: `calendar.events` approved; `calendar.calendarlist.readonly` is non-sensitive and needs no approval.
- [ ] Recheck the new capture paths below on a physical device. Use the following reusable checklist for release validation.

## Infrastructure
- [ ] Confirm production name, repo, Firebase/GCP project and unique ID, billing budget, US region.
- [ ] Enable Auth/Firestore/Pages, Calendar API, Cloud Run, IAM, Secret Manager, Artifact Registry.
- [ ] Configure separate OAuth client, authorized redirect URIs, Firebase authorized domain + default Firebase auth handler.
- [ ] Set production environment variables, WIF main/repo restriction, scoped runtime and deploy IAM, single SECRETS bundle with both required keys and TTL for OAuth state and deletion markers.
- [ ] CI, fresh npm ci/build and tests green; dependency/security review; deploy workflow green. Verify health and exact frontend version; define rollback.

## Integration and security
- [ ] Test authenticated and unauthenticated API; signed-in UID A cannot read/write UID B settings or token records (emulator and live).
- [ ] Test OAuth state and completion ticket one-time use/expiry, mismatched initiating UID, scope denial, token revoke, refresh/reconnect and session draft preservation.
- [ ] Verify Calendar API pagination, actual writable calendar names, default fallback, stale calendar, title/time/offset and duration, instant logging as an ordinary one-minute Calendar event with unchanged start timestamp and offset; confirm a 0-minute draft produces the same outgoing request as a 1-minute draft, idempotent retry and success link.
- [ ] Confirm no secrets, credentials, calendar details or GPS data in app logs and no auth/Calendar responses cached. Review least-privilege scopes for verification, review runtime IAM and retention/deletion.
- [ ] Test auto GPS disabled, denied, timeout, refreshed and manual typed values; account switching and sign-out.
- [ ] Test Chrome desktop / Android mobile / installed app and individual bookmark or home-screen shortcut; confirm destination start URL. Confirm keyboard/focus, screen reader labels, contrast, 320px layout, performance, back navigation.
- [ ] Test self-service account deletion on a disposable account: recent sign-in, revocation, recursive preset deletion, Firebase user removal, expired-session write denial, retry after a failed step, and preserved Google Calendar events.
- [ ] Complete owner-approved privacy policy (contact, data retention/deletion, revocation, Google API data use), public-domain ownership/branding, external OAuth consent/sensitive scope verification as applicable.
- [ ] Deploy production; test on dedicated calendar, confirm sign-in, log and retry; remove test artifacts. Link live app from portfolio and verify card.
- [ ] Review Cloud Logging automatic request URLs (OAuth callback carries a short-lived code and state; shortcut manifest URL may include title). Restrict access and configure log exclusion/redaction for those routes; never log bearer tokens or request bodies.

- [ ] Verify custom-domain GitHub Pages settings, HTTPS, 404 deep-link fallback, exact API CORS, Google popup and email-link completion in same and new browser; validate exact Cloud Run callback URI in OAuth client.

- [ ] Exercise manual and confirmed deep links (manual vs eligible automatic), title/parameter precedence, invalid/ambiguous calendar, GPS override/timeout, sign-in/reconnect, attempt failure, receipt refresh/back and repeated intentional bookmark launches. Verify deliberate opted-in dashboard shortcut auto-log, copied/installed confirmed links auto-log when eligible, ordinary links open drafts, and no custom notes/location/calendar overrides sent to manifest endpoint.

- [ ] Verify offset links (negative, positive, zero override, malformed, midnight/DST), saved shortcut offset, editable adjusted Date & time, auto-log and reconnect preserving the resolved timestamp.

- [ ] Visual release check: desktop/mobile landing and privacy, signed-in dashboard (empty/populated), shortcut editor, log form (manual/auto/reconnect/error), receipt, settings (connection/deletion) in light and dark; keyboard, long titles, zoom/reflow, native controls and installed app. Check all four calendar selectors for aligned chevrons, long option names, disabled/loading state, keyboard selection and forced-colors native-arrow fallback; verify date/preset controls, sticky navigation, aligned card/button rows and full entry-card activation at 320px, typical phones and desktop. Preserve native pickers and confirm no new dependencies, requests or Calendar behavior.

- [ ] Daily review: PR CI and deploy smoke tests; open /review directly and after email sign-in/OAuth reconnect. Confirm readable shared calendars, default/fallback, DST/day navigation, recurring/all-day/multi-day entries, location, formatting, safe link, close/Escape/focus and 320px desktop/mobile light/dark. Confirm cache reuse, refresh, empty/error/reconnect states, account switch and no Calendar writes during review.
- [x] Owner approved Daily Review production testing and revised privacy wording, accepting the pending verification risk. No new scopes or infrastructure changes.
- [x] Owner submitted the revised explanations and Review demo; Google approved the request (P0 above).
- [ ] Verify automatic start on default/query/shortcut duration, duration changes before and after manually setting start, explicit offset=0 and nonzero offsets, saved zero offset, midnight/DST, OAuth reconnect and retry. No UI layout changes.

- [ ] Check installed capture on Android using the P1 device checklist in ROADMAP.md. Verify receipt reload returns to an empty form and a failed request retains its original retry ID. Owner accepted Android share, QR scanning, Notes keyboard positioning, visible launcher icons and NFC UI/fallback. Test native NFC writing when a blank tag is available.
- [x] Authenticated Android Review: owner accepted edited modal/title and multiple external changes in v0.1.1 and deletion in v0.1.2. Selected day remains in context; regression covers last-entry deletion and focus restoration. Owner accepts the v0.1.3 two-second confirmation read with 15-second foreground fallback unchanged; no mandatory device retest.
- [ ] Confirm footer identifies running build; a subsequent release offers Update now/Later without reloading an unsaved draft.
