# Project working agreements

- Read README.md, ROADMAP.md, GLOSSARY.md and relevant ADRs before substantial work.
- Keep user-facing behavior, setup and roadmap current; distinguish implemented, tested, deployed and verified.
- Favor small vertical slices and test externally observable behavior first. Build and run frontend/API checks before handoff.
- Keep the app mobile-first, accessible, fast and visually restrained. Avoid new dependencies without a demonstrated need.
- Keep the project isolated: Firebase/GCP, runtime and deploy identities, secrets and database. Do not commit credentials. Never expose Google refresh/access tokens to the browser, logs or client-readable Firestore documents.
- CI/CD uses Node.js 24 for build and test commands and Node 24-compatible action releases. Verify action metadata (including composite dependencies) before upgrading; do not suppress runtime deprecation warnings. Keep deployed API runtime changes deliberate and separate.
- Use CI on PRs and main. Deploy automatically from main after checks using the production workflow; record live smoke-test evidence. Do not claim deployment without verification.
- For Windows users default to cmd.exe examples. Update the Drive project handoff with release changes; technical details live in the repo.

## Roadmap tracking

- Roadmap: before material planning or implementation, read the Captain's Log initiative tracker linked from the private Google Drive Project Index. At every decision, release, acceptance or handoff, update the affected stable initiative ID, status, priority, owner, next action, blocker and evidence; Done requires acceptance. Keep technical details and history in repo docs; the tracker owns live initiative metadata. Do not expose private tracker links or evidence in public commits. If Drive is unavailable, report the outstanding tracker update at handoff.
