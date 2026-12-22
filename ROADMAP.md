# Captain's Log roadmap and handoff

Updated 2026-12-22 · target: public v1 · Captain’s Log confirmed.

## Current baseline
- Implemented, locally verified: React/TypeScript/Tailwind build; instant/timed event serialization, shortcut link resolution and UID-bound encryption tests; separate client/server lockfiles; CI workflow.
- Implemented, not integrated: Google sign-in, account-scoped Firestore settings/shortcuts, log form, GPS, Calendar listing/insertion, authorization-code flow/refresh token storage, reconnection draft restore, install icons and manifest, deployment workflow.
- Deployed and smoke-tested: production v0.1.0 (0aaadfbd8d95787f7ee4bcfcd602037f886860e5), GitHub Pages custom domain, Firebase rules and Cloud Run revision captainslog-api-00002-2sb. GitHub Actions run 51142281303 attempt 3 succeeded; API health 200, unauthenticated calendars 401, exact frontend CORS, homepage, unauthenticated shortcut deep link and version.json verified. Authenticated Calendar and Android tests pending.
- No Calendar events were written during development.

## Phase 0 — Project foundation (deployed; integration pending)
Owner: IAM, Calendar OAuth client, SECRETS bundle and public Cloud Run access configured. Agent: production workflows deployed and verified; confirm OAuth callback/consent and live write through an authorized test account.

## Phase 1 — End-to-end first log (implemented, unverified)
An external Google test user signs in, connects Calendar once, selects writable calendar and logs an instant/timed event. Test on desktop and Android, including cross-origin OAuth callback and same-UID completion, token binding, state replay, expiry/revocation, zero-duration API behavior and retry safety. Owner reported a consent-return loop (oauth=failed). Both callback and completion previously collapsed errors; Settings did not display the failure. Add tested, sanitized diagnostics and actionable errors; owner retry must confirm successful authorization before recording the verification demo.

## Phase 2 — Settings, shortcuts and polish (implemented, unverified)
Verify account isolation; preferences, overrides, copying/bookmarking links, deep links, GPS permissions, accessibility and mobile layout. Review manifest behavior for individual Android shortcuts and confirm reliable install experience. Blocked by first successful integration.

## Phase 3 — Public launch (blocked)
Privacy draft statement removed and prior policy deployment verified. Verification preparation: narrow Calendar list scope, self-service account deletion with recent sign-in, server-only deletion marker and TTL, static crawlable privacy page, scope justifications and submission checklist. Owner confirmed Firebase Authentication Admin; TTL enablement commands executed by owner (activation pending confirmation); recent mail to support mailbox found; owner completed Branding/logo and declared scopes. Domain verification, end-to-end deletion/narrowed consent testing and Google submission remain pending. See docs/OAUTH-VERIFICATION.md. Publish only after release checklist. Add portfolio card with live URL after launch and verify it on the personal site.

## Phase 4 — Post-launch (deferred)
Measure launch tap count and cold-load speed; simplify only based on feedback. Offline logging, analytics, history, sharing and integrations are not v1.

## Local verification
- Production build; 20 frontend/backend behavioral tests; 1 Firestore emulator rule test covering owner, other user and anonymous access; API health, shortcut manifest and anonymous denial smoke test.
- Headless Chromium 390px landing page no horizontal overflow; signed-out direct link preserves query parameter. No authenticated browser or physical Android test yet.

- GitHub Pages / Cloud Run transition: email link and Google Calendar identity are separate; tested OAuth completion ownership, cross-origin manifest URLs and deep-link cleanup. See ADR 0002.
