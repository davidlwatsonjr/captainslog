# OAuth verification submission

Project: davidlwatsonjr-captainslog (25670161211). Status: submission materials prepared; owner reports successful production authorization following the secret correction. The unlisted three-minute demo exists, but its content could not be independently reviewed because playback stalled. Google Cloud Console unavailable to agent (HTTP 403). Owner submitted the logging-only verification materials; approval remains pending.

## Branding and audience (owner)
- [Branding](https://console.cloud.google.com/auth/branding?project=davidlwatsonjr-captainslog): Captain's Log; support/notification mailbox confirmed receiving mail; [existing square logo](https://captainslog.davidlwatsonjr.com/icon-512.png) (download PNG, then upload); homepage https://captainslog.davidlwatsonjr.com/; privacy URL https://captainslog.davidlwatsonjr.com/privacy/; authorized domain davidlwatsonjr.com. Verify domain in Search Console as project owner/editor. Confirm all registered callback/origin domains satisfy Google ownership requirements; if the Google-hosted run.app callback is rejected, configure a verified custom API domain and update both callback URL and deployment before submitting. Do not change the Firebase-managed client.
- External audience; use authorized test users for demonstration. Complete branding and sensitive-scope verification before public launch. No final compliance attestation without verifying actual behavior.
- [Data Access](https://console.cloud.google.com/auth/scopes?project=davidlwatsonjr-captainslog): remove calendar.readonly; retain Google sign-in identity scopes (openid/email/profile, as applicable) and add the two Calendar scopes below.

## Previously submitted scope justifications (logging-only release)
**calendar.calendarlist.readonly** — Captain's Log needs to display the names and identifiers of the signed-in user's writable calendars so they can choose a default, configure shortcuts and select the destination of a new log. The list is filtered to writer/owner access. The app does not read historical events or unrelated calendar settings.
**calendar.events** — Users explicitly submit timestamped event titles, optional notes/location and durations to a selected writable Google Calendar. This scope supports insertion on owned and shared writable calendars and retrieval of a single event by its generated ID only to confirm an uncertain retry. The app does not list, alter or delete existing calendar events. The narrower events.owned scope cannot support shared writable calendars, and app.created would require the app to create dedicated calendars.

## Revised justifications for Daily Review (owner follow-up pending)

Owner approved production testing of Review on December 22, including the revised privacy disclosure, and accepted the verification risk. These proposed explanations have not been submitted by the agent. The scope strings are unchanged; monitor the existing Google verification review and coordinate the revised app-purpose disclosure and demo as appropriate before public launch.

**calendar.calendarlist.readonly** — Captain’s Log uses calendar names and IDs to populate the logging destination, shortcut and default calendar selectors (writer or owner access) and the daily Review selector (reader or higher). It does not retrieve unrelated calendar settings.

**calendar.events** — Users explicitly create timestamped logs in owned and shared writable calendars. The app also lists events in a readable calendar for the specific local day the user selects and shows titles, date/time, location and notes. It retrieves an individual event to confirm an uncertain retry. Review never edits or deletes events; event history is not copied to persistent storage. The narrower events.readonly scope cannot create logs, and events.owned would exclude shared calendars. No new scopes are requested.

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
- [ ] Submit and respond to Google review; record approval before declaring public launch complete.

Use [Verification Center](https://console.cloud.google.com/auth/verification?project=davidlwatsonjr-captainslog) to submit scope explanations and demo after verifying the live behavior and branding. Respond to Google follow-ups. Official: [sensitive scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [user data policy](https://developers.google.com/terms/api-services-user-data-policy).
