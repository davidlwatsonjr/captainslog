# Captain's Log roadmap and handoff

Updated 2026-12-22 · target: public v1 · Captain’s Log confirmed.

## Current baseline
- Implemented, locally verified: React/TypeScript/Tailwind build; instant/timed event serialization, shortcut link resolution and UID-bound encryption tests; separate client/server lockfiles; CI workflow.
- Implemented, not integrated: Google sign-in, account-scoped Firestore settings/shortcuts, log form, GPS, Calendar listing/insertion, authorization-code flow/refresh token storage, reconnection draft restore, install icons and manifest, deployment workflow.
- Not deployed: public GitHub repo and dedicated Firebase/GCP project created; GitHub Pages/custom domain, Google/email authentication and Firestore configured per owner. Correct deployment/runtime identity variables; verify WIF project number, public Firebase SDK config, OAuth client, secret resources and IAM before first deployment.
- No Calendar events were written during development.

## Phase 0 — Project foundation (in progress)
Owner: correct two service-account values, confirm WIF project number, complete Firebase Web config and Google Calendar OAuth/Secret Manager setup, verify required IAM. Agent: seed public repo, update CI and GitHub Pages/source-deployment workflows, document and verify release.

## Phase 1 — End-to-end first log (implemented, unverified)
An external Google test user signs in, connects Calendar once, selects writable calendar and logs an instant/timed event. Test on desktop and Android, including cross-origin OAuth callback and same-UID completion, token binding, state replay, expiry/revocation, zero-duration API behavior and retry safety. Blocked by Phase 0 + OAuth configuration.

## Phase 2 — Settings, shortcuts and polish (implemented, unverified)
Verify account isolation; preferences, overrides, copying/bookmarking links, deep links, GPS permissions, accessibility and mobile layout. Review manifest behavior for individual Android shortcuts and confirm reliable install experience. Blocked by first successful integration.

## Phase 3 — Public launch (blocked)
Approve real privacy policy, data deletion and support process, least-privilege scopes, Google branding/domain and verification as applicable, production smoke tests, DNS/HTTPS, budgets, CI and rollback. Publish only after release checklist. Add portfolio card with live URL after launch and verify it on the personal site.

## Phase 4 — Post-launch (deferred)
Measure launch tap count and cold-load speed; simplify only based on feedback. Offline logging, analytics, history, sharing and integrations are not v1.

## Local verification
- Production build; 9 frontend/backend behavioral tests; 1 Firestore emulator rule test covering owner, other user and anonymous access; API health, shortcut manifest and anonymous denial smoke test.
- Headless Chromium 390px landing page no horizontal overflow; signed-out direct link preserves query parameter. No authenticated browser or physical Android test yet.

- GitHub Pages / Cloud Run transition: email link and Google Calendar identity are separate; tested OAuth completion ownership, cross-origin manifest URLs and deep-link cleanup. See ADR 0002.
