# ADR 0001: Server-side Calendar authorization

Accepted for v1 — 2026-12-22.

## Context
The app is multi-user and users want bookmarks to launch without routine Calendar re-consent. Firebase Auth establishes identity but does not refresh Google Calendar OAuth credentials. Browser-only token flows require explicit interaction when short-lived tokens expire.

## Decision
Use separate Google OAuth authorization-code flow with offline access after Firebase Google sign-in; connect once, then refresh Calendar access server-side. Verify Firebase ID tokens on API routes, bind the Google account using its provider subject, consume one-time expiring state with PKCE, verify the returned Google ID token and scopes, encrypt refresh tokens (AES-256-GCM, UID-bound) at rest with a Secret Manager key, and restrict token records to the runtime identity. Do not return Google access or refresh tokens to the browser. Redirect safely back to the original local route; retain draft only in per-user tab session storage during reconnect.

Use requested calendar.readonly and calendar.events scopes; consider narrowing calendar.readonly to calendar.calendarlist.readonly before verification (the listing interface supports it). Public launch requires OAuth branding, owner-approved privacy policy and sensitive-scope verification as applicable.

## Consequences
A dedicated backend and billing/IAM/secrets are necessary; an initial extra consent step and occasional re-consent after revocation remain. Firestore preferences/shortcuts keep strict owner-only client rules; Calendar is the event system of record. No offline posting or event history mirror.
