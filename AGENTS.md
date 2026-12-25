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

- Work tracking: before material planning or implementation, search repository GitHub Issues and the private Software Portfolio Project (see private Drive Project Index). Reuse the existing issue; create an independently verifiable issue for approved untracked work (use `to-tickets` for decomposition). Record priority, lifecycle, owner, next action, blockers/dependencies and acceptance criteria; keep stable initiative IDs. Link PRs, test and deployment evidence; leave open until acceptance, including manual gates; avoid automatic PR closing keywords when acceptance is pending. Update the issue at decision, implementation, deployment, acceptance and handoff. Keep private evidence, strategies and personal information in Drive; only sanitized references/status in public issues. Calendar is for actual owner time reservations, linked to the issue, never a second tracker. Report any unavailable or unverified issue/Project updates at handoff.

## Pull request handling

- Apply the portfolio Pull Request Handling Standard (private Google Drive Projects > Project Index). Use the installed `code-review` skill for standards/correctness and spec/intent reviews; `pr` is for PR descriptions. Applies to all authors and bots. Classify actual risk, review the complete diff and relevant contracts, and remediate findings. Passing CI alone is not sufficient.
- For major dependencies, auth/security, runtime, infrastructure or other high-risk changes, verify upstream breaking changes, advisories, actual engine/peer/runtime compatibility, dependency graph and lifecycle/package changes, and targeted integration/regression evidence. Critical or irreversible changes require specific approval and recovery plan. Do not merge unresolved material findings or missing material verification.
- For authorized merges, recheck exact head/base, current CI and reviews/mergeability; use a head-SHA guard. Verify applicable deployment and smoke evidence; distinguish merged, deployed and accepted. Report risk, decision, findings, verification and outstanding actions. Follow repo-specific release/roadmap rules and never expose private links or evidence in public commits.

## Portfolio app footer

- Follow the Portfolio App Footer Design Standard (private Google Drive Projects > Project Index). Keep app name, running version and short build, Privacy Policy, then David Watson linked to his website. Split desktop layout; centered metadata and links on separate rows at narrow widths. Preserve theme colors, link focus, privacy access before sign-in, and existing release stamping. No tagline or shared runtime dependency.
