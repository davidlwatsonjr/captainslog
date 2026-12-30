# OAuth verification submission

Project: davidlwatsonjr-captainslog (25670161211). Status: **approved by Google on 2026-12-29**. The owner confirmed on 2026-12-30 that the unverified-app warning is gone.

## Current status

- 2026-12-28: Google asked for explicit data protection disclosures in the privacy policy. PR #41 added them and the owner replied to the case.
- 2026-12-29: Google approved the OAuth App Verification request. The notice names one scope, `calendar.events`.
- 2026-12-29: The owner confirmed in [Data Access](https://console.cloud.google.com/auth/scopes?project=davidlwatsonjr-captainslog) that the app's data access is verified. `calendar.events` is the only sensitive scope. `calendar.calendarlist.readonly` and the identity scopes (`openid`, email, profile) are non-sensitive and need no approval.
- 2026-12-30: The owner confirmed that the unverified-app warning is gone.

**Keeping the approval valid:** new scopes or any change to the OAuth consent-screen configuration require a new verification request. Keep project owner and editor accounts current so Google's notices are received.

Everything below is the submission record, retained for reference and any future request. Its "pending" and "before submitting" wording is historical.

## Submission preparation record

The logging-only submission is now inaccurate because deployed Daily Review reads existing events for a user-selected calendar/day. The scope strings are unchanged. Proactively send the corrected explanation and updated demonstration rather than waiting for a reviewer to discover the mismatch. Freeze new API data uses, mutation features, storage and scope changes; address only verification/security/acceptance blockers.

**Owner/authorized agent:** check the existing Verification Center case, support/developer-contact inbox and spam. If the active case permits editing, supplement it there; if Google has emailed, reply to the verification thread with the revised explanations, accessible replacement demo, homepage/privacy URLs and an explicit description of the change. Do not cancel or duplicate the current request absent Google instructions. Record exact submitted materials, case reference/date/status, tested production commit and acknowledgement privately in the Drive handoff.

**Before filming:** reconcile published homepage and privacy statement against actual current behavior; check branding, authorized domains, OAuth client redirects/origins, external audience, configured/requested exact scopes and owner contacts. Validate all live acceptance gates in the release checklist, including 0-minute logging, completed-activity timing, selected-day read-only Review, token refresh/reconnect, account isolation, deletion/revocation, TTL activation and log exclusions. Inspect the Firebase web API key restrictions and rules; Firebase client API keys are intentionally public when appropriately restricted ([Firebase guidance](https://firebase.google.com/docs/projects/api-keys)).

**Auto-log product decision / residual risk:** owner explicitly restored one-click confirmed deep links as a core requirement. Eligible direct-looking or same-origin top-level `confirm=true` links (including bookmarks, CLI, installed shortcuts) can write once when signed in with Calendar connected; the dashboard retains a one-use UID/URL-bound intent. Known external referrals and embedded contexts require review, hidden tabs wait, claimed receipts and OAuth return never auto-submit, reconnect drafts stay manual. The referrer heuristic does not prove origin; suppressing referrers can induce unwanted writes. Disclose the actual behavior and safe usage. Retain input bounds, account isolation, writable-calendar validation, event-ID/retry protection, manifest privacy and no new scopes. Future optional rate limiting/abuse alerts and revocable signed URLs must not add a confirmation step to core links; reconsider if Google raises a specific concern.

**Replacement demo:** record the exact final deployed app with synthetic data and an authorized test account. Include app URL/branding/privacy, sign-in and the separate Calendar authorization journey in English with exact scopes, actual writable and readable calendar selectors, manual and opted-in shortcut logging/timing, a created event in Google Calendar, selected-day Review showing existing entries and details, and safe disconnect/deletion of a disposable account. Demonstrate all applicable OAuth integration paths; never display tokens/codes, secrets or private event details. Test playback and retain link privately. See [Google demo requirements](https://support.google.com/cloud/answer/13804565?hl=en) and [User Data Policy](https://developers.google.com/terms/api-services-user-data-policy). Public release remains blocked until approval is confirmed and new external consent succeeds without the unverified-app warning.

## Branding and audience (owner)
- [Branding](https://console.cloud.google.com/auth/branding?project=davidlwatsonjr-captainslog): Captain's Log; support/notification mailbox confirmed receiving mail; [existing square logo](https://captainslog.davidlwatsonjr.com/icon-512.png) (download PNG, then upload); homepage https://captainslog.davidlwatsonjr.com/; privacy URL https://captainslog.davidlwatsonjr.com/privacy/; authorized domain davidlwatsonjr.com. Verify domain in Search Console as project owner/editor. Confirm all registered callback/origin domains satisfy Google ownership requirements; if the Google-hosted run.app callback is rejected, configure a verified custom API domain and update both callback URL and deployment before submitting. Do not change the Firebase-managed client.
- External audience; use authorized test users for demonstration. Complete branding and sensitive-scope verification before public launch. No final compliance attestation without verifying actual behavior.
- [Data Access](https://console.cloud.google.com/auth/scopes?project=davidlwatsonjr-captainslog): remove calendar.readonly; retain Google sign-in identity scopes (openid/email/profile, as applicable) and add the two Calendar scopes below.

## Previously submitted scope justifications (logging-only release)
**calendar.calendarlist.readonly** — Captain's Log needs to display the names and identifiers of the signed-in user's writable calendars so they can choose a default, configure shortcuts and select the destination of a new log. The list is filtered to writer/owner access. The app does not read historical events or unrelated calendar settings.
**calendar.events** — Users explicitly submit timestamped event titles, optional notes/location and durations to a selected writable Google Calendar. This scope supports insertion on owned and shared writable calendars and retrieval of a single event by its generated ID only to confirm an uncertain retry. The app does not list, alter or delete existing calendar events. The narrower events.owned scope cannot support shared writable calendars, and app.created would require the app to create dedicated calendars.

## Revised justifications for Daily Review (owner reports submitted)

Owner approved production testing of Review on December 22, including the revised privacy disclosure, and accepted the verification risk. The owner handled the submission. The scope strings are unchanged; proactively reconcile the active review with the revised app-purpose disclosure and final-build demo before public launch.

**calendar.calendarlist.readonly** — Captain’s Log retrieves calendar names and IDs from the authorized Google Calendar account, asking Google to filter by minimum access role, to allow the user to select their default logging calendar, shortcut destination and individual log destination (only writer/owner calendars), and to choose a readable calendar (reader or higher) for Daily Review. The app does not add or remove calendar subscriptions, create calendars, or access unrelated settings. This read-only calendar-list scope is sufficient and necessary for these selectors.

**calendar.events** — Captain’s Log lets users create timestamped activity logs in their selected owned or shared writable Google Calendar. Users can explicitly submit the form, select an opted-in Auto-log shortcut, or launch an eligible confirmed URL (confirm=true) from a trusted bookmark, installed shortcut, or browser/command-line automation; when signed in and Calendar is connected, this creates an event without another confirmation. Ordinary links, detected external referrals, embedded contexts, invalid selections and reconnect drafts require review; claimed entries do not write again on refresh/back. The app also lists existing events for the specific local day and readable calendar the user selects, displaying title, date/time, location, description and event link for daily review; it looks up the single app-generated event ID to confirm an uncertain retry. Review is read-only: the app does not edit or delete existing events, and review history is held only temporarily in browser memory, not persistent storage. calendar.events.readonly cannot create logs; calendar.events.owned excludes shared writable and readable calendars; calendar.app.created requires separate app-created calendars rather than the user’s existing calendars. No new Calendar scopes are requested.

- Review the revised privacy policy. Extend the demo to show the calendar/day selectors, previous/next navigation, and full read-only entry notes. Verify with a dedicated test calendar, then submit the revised explanation and updated demonstration to Google or respond to the existing review thread as appropriate.
- No project/IAM/secret changes or re-consent are expected solely from this feature.

## Retention and owner tasks
- Owner ran both TTL commands on December 22; confirm both policies become ACTIVE in the default Firestore database:
  - `gcloud firestore fields ttls update expiresAt --collection-group=oauthStates --database="(default)" --enable-ttl --project=davidlwatsonjr-captainslog --async`
  - `gcloud firestore fields ttls update expiresAt --collection-group=accountDeletions --database="(default)" --enable-ttl --project=davidlwatsonjr-captainslog --async`
- Owner confirmed runtime Firebase Authentication Admin. Validate support@davidlwatsonjr.com mail delivery and Cloud Logging retention/search access. Configure log exclusions for OAuth callback and shortcut manifest query strings to minimize sensitive operational metadata; do not assert exclusion until confirmed.
- On a disposable account verify sign-in, event creation, refresh, disconnect, account deletion and stale session protection; inspect Firestore and Firebase Auth for that UID only, without displaying credentials. If deletion partially fails, user may sign in again and retry. After Auth removal, operator may remove a stuck marker only after at least 24h; verify account is gone and data purged first. Never delete existing Calendar events as part of account deletion.

## Demo and submission checklist (owner)
Owner recorded and uploaded an unlisted three-minute demo; the link is retained in the Drive handoff, not in this public repository. Before submitting, confirm it shows the complete OAuth grant flow, matching app branding and full English consent screen with exactly the submitted scopes, and each API-powered feature. Narration is helpful, not mandatory. Record a browser flow with a dedicated Google test account/calendar if any required content is missing; avoid personal calendar details, secrets or OAuth tokens. Show app URL, sign in, privacy page, separate Google Calendar consent with exactly the two requested scopes, writable calendar picker, create an event and open matching Google Calendar event, then Settings disconnect or delete a disposable account. Video should show actual interactions (not slides); upload as unlisted YouTube and include link. Show English consent screen and use the same client submitted for verification.

Production release check: [successful deployment run 51162588521](https://github.com/davidlwatsonjr/captainslog/actions/runs/51162588521); live [version.json](https://captainslog.davidlwatsonjr.com/version.json) matched commit `5f300241a93d785429df1ee47580aa3a6ecdda09`. Calendar client-secret correction deployed as SECRETS version 2; owner confirmed authorization success. No secret values recorded.

- [x] Branding/logo and Calendar scopes configured (owner confirmed).
- [x] Production deployment verified; owner confirmed live OAuth success.
- [x] Scope justifications prepared; unlisted video link supplied.
- [ ] Confirm video contents meet [Google's demo requirements](https://support.google.com/cloud/answer/13804565?hl=en).
- [ ] Confirm domain ownership, external audience/publishing status, exact scopes, TTL activation and deletion/revocation behavior.
- [x] Owner submitted original logging-only justification and demo.
- [x] Owner reports updated submission and replacement demo.
- [x] Google approved the request on 2026-12-29.
- [x] Validate a fresh external grant: owner confirmed the unverified-app warning is gone (2026-12-30).

Use [Verification Center](https://console.cloud.google.com/auth/verification?project=davidlwatsonjr-captainslog) to submit scope explanations and demo after verifying the live behavior and branding. Respond to Google follow-ups. Official: [sensitive scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [user data policy](https://developers.google.com/terms/api-services-user-data-policy).

## Owner recording checklist — replacement demonstration

Use a disposable Google test account (authorized in the project if still testing), a synthetic calendar with sample events, and preferably a shared writable and separate read-only calendar. Record English browser UI and narrate. Do not record passwords, authorization codes, tokens, secrets, or private event data. Clear/revoke the test grant first so the entire grant screen can be demonstrated.

1. Open the public homepage and privacy page; show app name, URL and logging + Daily Review purpose.
2. Show app sign-in (Google and email-link path if applicable), then Settings → Connect Google Calendar. Show the actual consent screen in English, exact two Calendar permissions plus identity/OpenID where presented, and complete the grant. Explain app sign-in is separate from Calendar authorization.
3. Set a writable calendar, create a synthetic timed log, open the matching event in Google Calendar, then log a zero-minute example (stored as a one-minute Calendar event) and show the original start. Show duration defaults to a completed activity, with optional explicit offsets.
4. Create/select an opt-in Auto-log shortcut on the dashboard. Copy its confirmed URL and open it as a fresh signed-in bookmark/browser launch; show automatic creation and the Logged receipt (no second confirmation). Show a plain link without confirm=true opening a reviewable draft and receipt refresh/back not duplicating an event. Demonstrate installed shortcut or command-line browser launch if available; explain the referrer heuristic and only use trusted confirmed links.
5. Open Review, select calendar and day, navigate to a different day and open an existing event detail. Show readable-only calendar if available; no edits/deletes, no persistent history.
6. In Settings demonstrate disconnect/reconnect with a manual draft preserved; optionally delete the disposable app account and verify Calendar entries remain. Never delete a real account for the demonstration.
7. Upload as unlisted YouTube video, test playback in a signed-out browser and save URL. Supplement existing Google case with the two revised justifications above, live privacy/homepage URLs and updated demo. Explicitly note selected-day read-only Review and restored confirmed URL auto-log; no scope expansion. Do not submit until authenticated acceptance and deployment checks pass. Follow Google’s instructions if the case disallows updates.
