# Captain's Log roadmap and handoff

Updated 2026-12-22 · target: public v1 · Captain’s Log confirmed.

## Current baseline
- Implemented, locally verified: React/TypeScript/Tailwind build; instant/timed event serialization, shortcut link resolution and UID-bound encryption tests; separate client/server lockfiles; CI workflow.
- Implemented: Google sign-in, account-scoped Firestore settings/shortcuts, log form, GPS, Calendar listing/insertion, authorization-code flow/refresh token storage, reconnection draft restore, install icons and manifest, deployment workflow.
- Deployed and smoke-tested: production v0.1.0 (0aaadfbd8d95787f7ee4bcfcd602037f886860e5), GitHub Pages custom domain, Firebase rules and Cloud Run revision captainslog-api-00002-2sb. GitHub Actions run 51142281303 attempt 3 succeeded; API health 200, unauthenticated calendars 401, exact frontend CORS, homepage, unauthenticated shortcut deep link and version.json verified. Latest corrected-secret release: commit `5f300241a93d785429df1ee47580aa3a6ecdda09`, [successful workflow 51162588521](https://github.com/davidlwatsonjr/captainslog/actions/runs/51162588521); live `/version.json` matches. Owner confirmed successful Calendar authorization and exercised the app. Detailed authenticated regression tests and Android tests remain pending.
- No Calendar events were written during development.

## Phase 0 — Project foundation (deployed; owner confirmed live OAuth)
Owner: IAM, Calendar OAuth client, SECRETS bundle and public Cloud Run access configured. Agent: production workflows deployed and verified; OAuth code exchange initially failed (`invalid_client`); owner corrected the Calendar client secret in SECRETS version 2, disabled version 1, and confirmed successful retry.

## Phase 1 — End-to-end first log (instant-log regression fix; live retest pending)
An external Google test user signs in, connects Calendar once, selects writable calendar and logs an instant/timed event. Test on desktop and Android, including cross-origin OAuth callback and same-UID completion, token binding, state replay, expiry/revocation, zero-duration API behavior and retry safety. The consent-return loop was diagnosed using tested, sanitized diagnostics. Owner confirmed the corrected deployment works and recorded an unlisted three-minute demo; video contents still need review (browser playback stalled). Owner reported a title-only 0-minute submission returned Google HTTP 400. The outgoing payload had identical start/end; server now supplies a one-minute compatibility end, retains endTimeUnspecified and the original start, and rejects invalid intervals. Owner subsequently confirmed 1-minute logging succeeded but 0-minute logging continued to fail on deployed workflow 51167982569. Exact provider reason was discarded; the two outgoing payload differences were the unspecified-end flag and UTC formatting of the compatibility end. The follow-up fix maps instant logs to ordinary one-minute events with the start offset and endTimeUnspecified=false; differential regression compares the outgoing payload to the working one-minute case. Allowlisted Calendar error diagnostics added; authenticated 0-minute retest remains pending.

## Phase 2 — Settings, shortcuts and polish (auto-log implemented; live retest pending)
Verify account isolation; preferences, overrides, copying/bookmarking links, deep links, GPS permissions, accessibility and mobile layout. Review manifest behavior for individual Android shortcuts and confirm reliable install experience. First integration blocker cleared; targeted tests remain. Added explicit confirm=true one-click logging, duration/location/notes/calendar URL overrides, optional Auto-log shortcut setting and distinct confirmed install manifest, bounded GPS wait, safe calendar resolution, auth continuation, history-claim idempotency and recovery. 37 local behavioral tests and build passed; live authenticated bookmark, refresh/reconnect and Android install checks remain.

## Phase 3 — Public launch (blocked)
Privacy draft statement removed and prior policy deployment verified. Verification preparation: narrow Calendar list scope, self-service account deletion with recent sign-in, server-only deletion marker and TTL, static crawlable privacy page, scope justifications and submission checklist. Owner confirmed Firebase Authentication Admin; TTL enablement commands executed by owner (activation pending confirmation); recent mail to support mailbox found; owner completed Branding/logo and declared scopes. Owner supplied the unlisted demonstration; existence and duration verified, content review pending because playback stalled. Scope justifications and submission checklist are ready. Confirm domain verification, TTL activation, deletion/revocation and exact consent demonstration before owner submits via Verification Center. Google approval remains pending. See docs/OAUTH-VERIFICATION.md. Publish only after release checklist. Add portfolio card with live URL after launch and verify it on the personal site.

## Phase 4 — Post-launch (deferred)
Measure launch tap count and cold-load speed; simplify only based on feedback. Offline logging, analytics, history, sharing and integrations are not v1.

## Local verification
- Production build; 37 frontend/backend behavioral tests; 1 Firestore emulator rule test covering owner, other user and anonymous access; API health, shortcut manifest and anonymous denial smoke test.
- Headless Chromium 390px landing page no horizontal overflow; signed-out direct link preserves query parameter. Owner successfully exercised production; no independent authenticated browser or physical Android test yet.

- GitHub Pages / Cloud Run transition: email link and Google Calendar identity are separate; tested OAuth completion ownership, cross-origin manifest URLs and deep-link cleanup. See ADR 0002.
