# Captain's Log

Fast, mobile-first timestamped event logging to Google Calendar. React + TypeScript + Vite + Tailwind, GitHub Pages, Firebase Auth/Firestore, and an independent Node.js 24 Cloud Run API.

## Status

See [roadmap](ROADMAP.md), [spec](docs/SPEC.md), [glossary](GLOSSARY.md), [ADRs](docs/adr/) and [release checklist](docs/RELEASE.md). The production deployment is operational; The owner confirmed Calendar authorization works after the client-secret correction; Google verification and authenticated deletion tests remain pending.

## Local development

Node.js 24 and npm required. From repo root (Windows cmd):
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
7. Push/merge main or run Deploy manually. CI checks TypeScript, unit tests and Firestore rules before deploying. Source deploy uses Cloud Build; Firebase CLI publishes only Firestore rules. After first Cloud Run deploy, enable public invocation once in console; Firebase app tokens still protect all nonpublic-data API endpoints. Rerun deployment and verify HTTP 200 health, 401 anonymous calendars, CORS, then Pages. Build publishes /version.json, /404.html (SPA deep links) and CNAME.

## Design

Firestore stores per-account settings and shortcuts; Calendar grants use server-only encrypted credentials. App authentication (Google or email link) and Calendar identity are separate. Calendar auth uses OAuth code flow, PKCE, nonce, single-use state and a second short-lived completion ticket that requires the initiating Firebase UID to prove its identity after redirect. Tokens never reach the browser. A draft is temporarily kept in per-UID tab storage during reconnect. Logs go directly to Calendar, no offline queue/event mirror. A client-generated event ID supports retry safety. Instant logs retain the user-selected timestamp and zero-minute UI duration. The server sends an ordinary one-minute event, preserving the original timestamp and local UTC offset; equal start/end and the unspecified-end variant were rejected in production. Google Calendar displays a one-minute event, while the app still offers 0 minutes. Verify the resulting Calendar entry live.

Shortcut installs use a per-shortcut manifest generated on the API with absolute frontend URLs and strict cross-origin headers; verify on Android. Browser bookmarks are supported.

Run rules tests with Java 21:
```bat
npx --yes firebase-tools@15.40.0 emulators:exec --only firestore --project demo-captainslog "npm run test:rules"
```

References: [Firebase email link](https://firebase.google.com/docs/auth/web/email-link-auth), [Google popup guidance](https://firebase.google.com/docs/auth/web/redirect-best-practices), [Cloud Run source deployment](https://cloud.google.com/run/docs/deploying-source-code), [Google OAuth code flow](https://developers.google.com/identity/protocols/oauth2/web-server), [OAuth verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification).

For Google OAuth submission and deletion operations, see [verification guide](docs/OAUTH-VERIFICATION.md).

## OAuth troubleshooting

If consent returns to Settings without connecting Calendar, the page shows a safe reason code (also in `oauthReason` on the URL). Retry with both Calendar permissions selected. If the error persists, report the reason code only; do not share the callback URL, authorization code, tokens, or secret. Cloud Run emits structured `calendar_oauth_failure` records with phase, fixed reason and allowlisted Google error code; no request payload, user identifiers, credentials or provider descriptions. Filter those records in Logs Explorer instead of dumping request logs.

## Calendar event troubleshooting

For a Calendar rejection, the API logs `calendar_api_failure` with operation, HTTP status and an allowlisted Google reason (or `unknown`). The UI displays an allowlisted reason on HTTP 400 if available. No raw provider messages, user/event details, request paths or credentials are logged. Earlier generic 400 responses discarded the provider JSON, so their exact reason cannot be recovered from application logs.
