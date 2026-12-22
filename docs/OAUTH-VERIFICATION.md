# OAuth verification submission

Project: davidlwatsonjr-captainslog (25670161211). Status: preparation; Google Cloud Console unavailable to agent (HTTP 403). Not submitted or approved.

## Branding and audience (owner)
- [Branding](https://console.cloud.google.com/auth/branding?project=davidlwatsonjr-captainslog): Captain's Log; support/notification mailbox confirmed receiving mail; [existing square logo](https://captainslog.davidlwatsonjr.com/icon-512.png) (download PNG, then upload); homepage https://captainslog.davidlwatsonjr.com/; privacy URL https://captainslog.davidlwatsonjr.com/privacy/; authorized domain davidlwatsonjr.com. Verify domain in Search Console as project owner/editor. Confirm all registered callback/origin domains satisfy Google ownership requirements; if the Google-hosted run.app callback is rejected, configure a verified custom API domain and update both callback URL and deployment before submitting. Do not change the Firebase-managed client.
- External audience; use authorized test users for demonstration. Complete branding and sensitive-scope verification before public launch. No final compliance attestation without verifying actual behavior.
- [Data Access](https://console.cloud.google.com/auth/scopes?project=davidlwatsonjr-captainslog): remove calendar.readonly; retain Google sign-in identity scopes (openid/email/profile, as applicable) and add the two Calendar scopes below.

## Scope justifications (paste into submission)
**calendar.calendarlist.readonly** — Captain's Log needs to display the names and identifiers of the signed-in user's writable calendars so they can choose a default, configure shortcuts and select the destination of a new log. The list is filtered to writer/owner access. The app does not read historical events or unrelated calendar settings.
**calendar.events** — Users explicitly submit timestamped event titles, optional notes/location and durations to a selected writable Google Calendar. This scope supports insertion on owned and shared writable calendars and retrieval of a single event by its generated ID only to confirm an uncertain retry. The app does not list, alter or delete existing calendar events. The narrower events.owned scope cannot support shared writable calendars, and app.created would require the app to create dedicated calendars.

## Retention and owner tasks
- Owner ran both TTL commands on December 22; confirm both policies become ACTIVE in the default Firestore database:
  - `gcloud firestore fields ttls update expiresAt --collection-group=oauthStates --database="(default)" --enable-ttl --project=davidlwatsonjr-captainslog --async`
  - `gcloud firestore fields ttls update expiresAt --collection-group=accountDeletions --database="(default)" --enable-ttl --project=davidlwatsonjr-captainslog --async`
- Owner confirmed runtime Firebase Authentication Admin. Validate support@davidlwatsonjr.com mail delivery and Cloud Logging retention/search access. Configure log exclusions for OAuth callback and shortcut manifest query strings to minimize sensitive operational metadata; do not assert exclusion until confirmed.
- On a disposable account verify sign-in, event creation, refresh, disconnect, account deletion and stale session protection; inspect Firestore and Firebase Auth for that UID only, without displaying credentials. If deletion partially fails, user may sign in again and retry. After Auth removal, operator may remove a stuck marker only after at least 24h; verify account is gone and data purged first. Never delete existing Calendar events as part of account deletion.

## Demo (owner)
Record browser flow with a dedicated Google test account/calendar; avoid personal calendar details, secrets or OAuth tokens. Show app URL, sign in, privacy page, separate Google Calendar consent with exactly the two requested scopes, writable calendar picker, create an event and open matching Google Calendar event, then Settings disconnect or delete a disposable account. Video should show actual interactions (not slides); upload as unlisted YouTube and include link. Show English consent screen and use the same client submitted for verification.

Use [Verification Center](https://console.cloud.google.com/auth/verification?project=davidlwatsonjr-captainslog) to submit scope explanations and demo after verifying the live behavior and branding. Respond to Google follow-ups. Official: [sensitive scopes](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [user data policy](https://developers.google.com/terms/api-services-user-data-policy).
