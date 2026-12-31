# Captain's Log

Fast, mobile-first timestamped event logging and daily review in Google Calendar. React + TypeScript + Vite + Tailwind, GitHub Pages, Firebase Auth/Firestore, and an independent Node.js 24 Cloud Run API.

## Status

See [roadmap](ROADMAP.md), [spec](docs/SPEC.md), [glossary](GLOSSARY.md), [ADRs](docs/adr/) and [release checklist](docs/RELEASE.md). The production deployment is operational. Google approved the OAuth verification request on 2026-12-29. On 2026-12-30 the owner confirmed that the unverified-app warning is gone. Release security and privacy acceptance remains before public launch.

## Local development

Node.js 24.12.0 or later on the Node 24 line and npm required (Firebase SDK minimum). From repo root (Windows cmd):
```bat
copy .env.example .env.local
npm ci
npm test
npm run dev
```
Set local Firebase web config and API URL in .env.local. Real OAuth should use a registered trusted origin, or test the deployed site. On GitHub Pages the Firebase auth domain stays the Firebase-hosted handler (`davidlwatsonjr-captainslog.firebaseapp.com`), not the Pages hostname. Google popup sign-in and email magic-link sign-in are independent from Google Calendar authorization.

API: `cd server`, `npm ci`, `npm test`; `npm start` requires ADC, APP_ORIGIN, API_ORIGIN, GOOGLE_CLIENT_ID and SECRETS (the .env-format bundle described below). Never commit secrets or copy production refresh tokens.

## Production setup

Project `davidlwatsonjr-captainslog`; source `davidlwatsonjr/captainslog` (public, main); frontend `https://captainslog.davidlwatsonjr.com`; Cloud Run `captainslog-api`, `us-east1`.

1. Enable billing/budget, Firebase Google and email-link sign-in, Firestore native mode, Calendar API, Cloud Run, Cloud Build, Artifact Registry, Secret Manager, IAM Credentials and STS. Save the **public** Firebase Web SDK config and the separate Calendar OAuth Web client **ID** in `config/production.json`. Do not put secrets there.
2. Google Auth Platform: configure external audience, branding, support email, authorized domain, privacy URL and the two Calendar scopes in the ADR; create a separate Calendar Web OAuth client. Register the exact redirect URI `https://captainslog-api-PROJECT_NUMBER.us-east1.run.app/api/oauth/callback`. Firebase sign-in has its own OAuth handler and does not request Calendar scopes. Complete applicable sensitive-scope verification and publish externally before full public launch. Test with an authorized Google account and test calendar first.
3. Secret Manager: create one secret named `SECRETS`. Production currently pins version 2; version 1 was disabled after correcting an invalid OAuth client secret. Its .env-format payload contains two lines: `calendar-oauth-client-secret=<OAuth web client secret>` and `calendar-token-encryption-key=<base64 of 32 cryptographically random bytes>`. Cloud Run injects the pinned version as the SECRETS environment variable; the server parses and validates it at startup. Generate the latter locally using Node: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Enter it directly in Secret Manager. Never send it in chat, email, repository variables or code. Keep the encryption key securely backed up; do not change it without re-encrypting tokens. For an OAuth client-secret rotation, create a new SECRETS version retaining the same encryption key, then update the pinned version in the workflow. Enable Firestore TTL on `oauthStates.expiresAt` and `accountDeletions.expiresAt` (see verification guide); expired state and completion tickets are rejected regardless of TTL.
4. Service accounts: deploy identity `github-captainslog-deploy` gets Cloud Run Source Developer, Service Usage Consumer, Firebase Rules Admin and Service Account User on the runtime account. Grant Cloud Run Builder to the **actual Cloud Build identity**, normally the project's Compute Engine default service account (check Cloud Build configuration); no need for broad editor/admin. Runtime `captainslog-database-user` gets Firebase Authentication Admin (self-service account deletion), Datastore User and Secret Manager Secret Accessor on just the SECRETS secret. Restrict WIF to this repo ID 1507401324, owner ID 1317267 and main. Give the WIF principal Workload Identity User on the deploy account only. Initial public service invocation is a one-time owner action in Cloud Run; do not grant Cloud Run Admin solely for that.
5. GitHub Actions needs only three repo variables:
   - `GCP_WORKLOAD_IDENTITY_PROVIDER`: exact provider resource in the Captain's Log project/pool.
   - `GCP_DEPLOY_SERVICE_ACCOUNT`: `github-captainslog-deploy@davidlwatsonjr-captainslog.iam.gserviceaccount.com`.
   - `GCP_RUNTIME_SERVICE_ACCOUNT`: `captainslog-database-user@davidlwatsonjr-captainslog.iam.gserviceaccount.com`.
   The workflow rejects identities from any other project. Other non-sensitive config lives in repo; service secrets stay in Secret Manager.
6. GitHub Pages source: GitHub Actions; custom domain captainslog.davidlwatsonjr.com (Squarespace CNAME pointing at davidlwatsonjr.github.io), enforce HTTPS. In Firebase Auth add this domain to Authorized domains; keep default Firebase auth handler and verify email-template domain if configured. No Firebase Hosting deployment.
7. Push/merge main or run Deploy manually. Pushes that change only docs, tests or non-deploy workflows do not deploy. CI checks TypeScript, unit tests and Firestore rules before deploying. Source deploy uses Cloud Build; Firebase CLI publishes only Firestore rules. After first Cloud Run deploy, enable public invocation once in console; Firebase app tokens still protect all nonpublic-data API endpoints. Rerun deployment and verify HTTP 200 health, 401 anonymous calendars, CORS, then Pages. Build publishes /version.json, /404.html (SPA deep links) and CNAME.

## Design

Firestore stores per-account settings and shortcuts; Calendar grants use server-only encrypted credentials. App authentication (Google or email link) and Calendar identity are separate. Calendar auth uses OAuth code flow, PKCE, nonce, single-use state and a second short-lived completion ticket that requires the initiating Firebase UID to prove its identity after redirect. Tokens never reach the browser. A draft is temporarily kept in per-UID tab storage during reconnect. Logs go directly to Calendar, no offline queue/event mirror. A client-generated event ID supports retry safety. Instant logs retain the user-selected timestamp and zero-minute UI duration. The server sends an ordinary one-minute event, preserving the original timestamp and local UTC offset; equal start/end and the unspecified-end variant were rejected in production. Google Calendar displays a one-minute event, while the app still offers 0 minutes. Verify the resulting Calendar entry live.

Shortcut installs use a per-shortcut manifest generated on the API with absolute frontend URLs and strict cross-origin headers; verify on Android. Browser bookmarks are supported.

Run rules tests with Java 21:
```bat
npx --yes firebase-tools@15.40.0 emulators:exec --only firestore --project demo-captainslog "npm run test:rules"
```

References: [Firebase email link](https://firebase.google.com/docs/auth/web/email-link-auth), [Google popup guidance](https://firebase.google.com/docs/auth/web/redirect-best-practices), [Cloud Run source deployment](https://cloud.google.com/run/docs/deploying-source-code), [Google OAuth code flow](https://developers.google.com/identity/protocols/oauth2/web-server), [OAuth verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification).

For Google OAuth submission and deletion operations, see [verification guide](docs/OAUTH-VERIFICATION.md).

## Daily review

The app header stays visible while scrolling. Review opens at `/review`, defaulting to today and the configured logging calendar (or primary/first readable calendar). Choose a readable calendar, use the date picker or previous/next/Today controls, and select an entry to see its full time, duration, location and notes. The review is read-only and includes existing Calendar events, including recurring instances and all-day entries. Times use the device's local timezone; previous instant logs stored as one-minute Calendar events display their actual one-minute duration.

The API computes no calendar history mirror: it reads the requested local-midnight interval using the existing authenticated Calendar grant. The list is filtered to reader or higher; logging still uses writer or higher. A 14-day-result, 60-second in-memory cache deduplicates requests while the view is open; Refresh reloads calendars and entries. Returning to visible Review silently reloads the entire selected day, invalidates other cached days and updates or closes the detail dialog if the event changed or disappeared. Every visible focus, visibility, resume, page restore or reconnect signal schedules a fresh day read, coalescing a burst without a cooldown or Calendar-link prerequisite. A second read after two seconds covers delayed external mutations; a 15-second visible-only fallback covers missing lifecycle signals. Hidden/offline views do not poll. The detail modal is derived from the same current list by event ID and closes when a successful fresh list no longer contains that ID. A failed refresh retains the last loaded entries with a retry notice (authorization failures still require reconnection). The cache is discarded on leaving Review or changing accounts. No additional OAuth scopes are required.

## App version and updates

The footer shows the running bundle’s version and short build ID, not the latest published version. The same build embeds its identity and publishes /version.json (including the existing commit field). The app checks the network-only manifest on launch, foreground, reconnect and every 60 seconds while visible. New builds prompt Update now or Later, never automatically reload an active log or install an app-shell worker. Save any draft before updating.

## Visual design

The interface uses system fonts, the existing Captain’s Log logo, a responsive navy/teal design, native form controls and locally defined lightweight icons. Light/dark modes follow the device; keyboard focus and reduced-motion preferences are respected. All calendar pickers use one shared native-select treatment: a theme-aware decorative chevron, consistent control insets, reserved space for long selections and the platform arrow in forced-colors mode. Native keyboard, touch and assistive-technology behavior is preserved. The theme regression test checks WCAG AA text, control-boundary, interaction-state and focus-indicator contrast. The footer links to [David Watson’s portfolio](https://davidlwatsonjr.com/), matching the other apps; the outbound link suppresses the referrer.

## OAuth troubleshooting

If consent returns to Settings without connecting Calendar, the page shows a safe reason code (also in `oauthReason` on the URL). Retry with both Calendar permissions selected. If the error persists, report the reason code only; do not share the callback URL, authorization code, tokens, or secret. Cloud Run emits structured `calendar_oauth_failure` records with phase, fixed reason and allowlisted Google error code; no request payload, user identifiers, credentials or provider descriptions. Filter those records in Logs Explorer instead of dumping request logs.

## Calendar event troubleshooting

For a Calendar rejection, the API logs `calendar_api_failure` with operation, HTTP status and an allowlisted Google reason (or `unknown`). The UI displays an allowlisted reason on HTTP 400 if available. No raw provider messages, user/event details, request paths or credentials are logged. Earlier generic 400 responses discarded the provider JSON, so their exact reason cannot be recovered from application logs.


## One-click log links

`/log?entry=Walk+Dogs&duration=15&offset=-120&location=Home&notes=Morning+walk&calendar=Logged+Events&confirm=true`

- `entry`: required title for automatic submission (200 characters); optional `shortcut` is the ID of your saved shortcut.
- `duration`: decimal minutes, truncated to whole minutes and clamped to 0–10,080; invalid or omitted values use the shortcut/default.
- `offset`: signed elapsed minutes relative to the time the log form opens; negative is earlier, positive is later, zero is now. Truncated to whole minutes and clamped to −10,080…10,080 (one week either way); invalid or omitted values use a nonzero shortcut offset if configured, otherwise automatic timing. An explicit URL offset (including zero) fixes the start time; it does not change when duration changes.
- `location`: free-form text, address or coordinates (1,000 characters). Explicit location, including an empty value, suppresses GPS.
- `notes`: plain text (4,000 characters); HTML is escaped before sending to Google.
- `calendar`: a writable calendar ID (including `primary`) or an exact, unique calendar name. Missing/ambiguous matches require manual selection.
- `confirm=true`: exact, single value with exactly one nonblank entry requests automatic logging. Without it, the link opens a draft for review. Absolute date/time parameters are ignored. The resolved timestamp is preserved through reconnect and retries.

Without an explicit start time, the displayed start time is the form-open time (rounded to the minute) minus the duration. Changing duration adjusts the start, not the end. Zero-valued duration and shortcut time fields are ready for typing on focus; clearing a field means zero. Manually editing Date & time fixes the start for the remainder of the draft; duration changes then adjust only the end. Reconnects and retries preserve the original anchor and the explicit/automatic mode; pre-upgrade saved drafts retain their resolved start.

Explicit query values override shortcut defaults, then account defaults. A saved shortcut offset of zero (including legacy shortcuts) means automatic timing; a nonzero saved offset fixes the start. Use `offset=0` in a URL to explicitly start at form-open time. Copied links and installed shortcuts resolve the saved offset by shortcut ID; use a browser bookmark for a custom `offset` override. The shortcut editor's Auto-log checkbox generates a confirmed link for copying, installing and dashboard navigation. A deliberate dashboard selection also uses a short-lived, one-use in-memory intent bound to the Firebase UID and exact shortcut URL; invalid/replayed dashboard intent cannot fall back to URL confirmation. Direct-looking or same-origin confirmed links, including bookmarks and browser launches from CLI/NFC, can also auto-log after sign-in. Known external referrers and embedded pages require review; hidden tabs wait for visibility. Auto-log waits for writable calendars; GPS has a 1.5-second maximum wait and is optional. Calendar reconnect restores an editable draft requiring manual submission; failed submission restores an editable draft. The URL is replaced before sending, a history entry retains its account-bound event ID for manual retry, and success clears the pending draft and displays the Logged receipt in memory. Reloading the clean /log page opens a new form. Refreshing that receipt or returning to a claimed entry does not auto-submit; reopening a saved confirmed bookmark is a fresh invocation.

**Security:** A site can suppress referrers; a direct-looking confirmed URL is not proof of intent. A signed-in user with connected Calendar can be induced to create an unwanted entry by opening such a link. Do not use untrusted confirmed links; use confirmed URLs only for your own bookmarks, installed shortcuts, scripts and trusted automation. Authorization, writable-calendar selection, input bounds, visible top-level auto-log, in-memory dashboard intent and history/event-ID replay protection limit impact but do not eliminate this risk. URLs can be retained by browsers, email sign-in links and infrastructure; avoid sensitive notes or location. Per-shortcut Android manifests preserve entry, shortcut ID and confirmation mode; private custom parameters are not sent to the public manifest endpoint. Verify request-log exclusions. Optional future mitigations: per-account rate limits with generous burst allowance and abuse alerts without event content, an opt-in/opt-out control for external auto-log, and scoped revocable signed links that need no extra tap. Do not block the core confirmed URL workflow or delay verification for these enhancements unless actual review findings require it.

### Visual regression evidence

Run `npm run build:visual` and `npm run test:visual` after installing Chromium (`npx playwright install chromium`). The independent, test-only fixture renders the real Daily Review component with synthetic calendar and entry data through its existing service seam. It is excluded from production `dist`; no Firebase sign-in or Calendar requests are made. At 320/768/1280 CSS pixels in light and dark, tests check native-select keyboard selection, trailing chevron spacing/centering, reserved text space, noninteractive decoration, reflow, entry dialog focus and axe WCAG checks. The candidate also exercises Calendar-return refresh, coalesced focus/visibility signals, changed notes, rapid successive returns, delayed deletion, deletion of the last event, multiple unrelated changes and transient failure. CI uploads paired baseline/candidate screenshots and advisory highlighted pixel differences. Native OS picker rendering and real signed-in flows remain physical-device/verification acceptance; OAuth and auto-log behavior are unchanged.


### Capture from another app or device

- On compatible installations, long-press the main app icon for Log event, Shortcuts, Daily Review or Settings (in that order, with dedicated icons). Installed launcher menus may take time to refresh. Existing shortcut-specific installs retain their launch URLs.
- Share text or a URL to Captain’s Log while signed in. Review the title and Notes, add a title if needed, then submit. Shared text never authorizes auto-log. The /share/ worker intercepts only share POST navigations. No offline queue or page cache. If sign-in takes you to a different tab, share again.
- Choose **QR / NFC** on a saved shortcut. Save a PNG or write a blank NFC sticker on a supported phone. You can also copy the URL to an NFC writer app on any device with clipboard support. Keep a compatible blank tag against the back of the phone until the write succeeds. Cancel at any time; a pending write times out after 60 seconds. NFC permission, adapter and transfer failures have distinct guidance. Generated links default to drafts. Only enable Auto-log for private codes or stickers. The title and shortcut ID are readable and existing tags do not change when you edit the preset.
- Prefilled entries focus six-row Notes at the end, with a blank paragraph when space permits. Trailing whitespace is trimmed on submission. The layout resizes with the on-screen keyboard on compatible Android browsers, and Notes is realigned when its visible viewport shrinks while focused. The browser may require a tap to open the keyboard after a direct launch or refresh.

Run `npm run test:capture` for isolated Chromium capture checks with fake account, Calendar and NFC services. They use a real share POST and service worker. The fixture is excluded from production. Check the installed OS share sheet, icon shortcuts and physical tag writing separately.

Release automation, user-facing notes and the curated public roadmap: see [release-notes/README.md](release-notes/README.md).
