# Project working agreements

- Read README.md, ROADMAP.md, GLOSSARY.md and relevant ADRs before substantial work.
- Keep user-facing behavior, setup and roadmap current; distinguish implemented, tested, deployed and verified.
- Favor small vertical slices and test externally observable behavior first. Build and run frontend/API checks before handoff.
- Keep the app mobile-first, accessible, fast and visually restrained. Avoid new dependencies without a demonstrated need.
- Keep the project isolated: Firebase/GCP, runtime and deploy identities, secrets and database. Do not commit credentials. Never expose Google refresh/access tokens to the browser, logs or client-readable Firestore documents.
- Use CI on PRs and main. Deploy automatically from main after checks using the production workflow; record live smoke-test evidence. Do not claim deployment without verification.
- For Windows users default to cmd.exe examples. Update the Drive project handoff with release changes; technical details live in the repo.
