# ADR 0002: GitHub Pages and separate app and Calendar identities

Accepted 2026-12-22. Supersedes hosting/origin and same-Google-subject assumptions in ADR 0001; all other credential security principles remain.

## Decision
Use public GitHub Pages frontend (custom domain) and separate Cloud Run API in us-east1, source-deployed using the existing three-variable WIF convention. Use Firebase's default authentication handler with Google popup and email magic links; Pages uses an index copy at 404.html for deep links. Strict CORS permits the Pages origin. OAuth callback is at the deterministic Cloud Run URL; return route is constrained to known frontend paths. Per-shortcut manifests use absolute frontend URLs.

Any Firebase user can explicitly authorize a Google Calendar account, regardless of their app sign-in method. Verify provider nonce and grants; after consuming the OAuth start state, stage the encrypted credential under a separate one-time expiring completion ticket. Require the initiating Firebase UID to authenticate to finalize the grant. This prevents cross-account grant attachment even if an authorization URL is passed to another person. The Calendar identity remains distinct from app identity; future providers are out of scope.

Keep non-sensitive web config and Calendar client ID in versioned production config. A single Secret Manager resource (SECRETS) holds both Calendar credentials in .env format; Cloud Run injects a pinned version and the runtime parses it without logging values. Only the runtime has access; preserve the encryption key across rotations; workflow fails safely when public configuration is absent or service accounts are cross-project.

## Consequences
The Pages origin cannot serve Firebase's auth helper; Google popup replaces redirect fallback. OAuth and email links need live testing on Android and desktop. Public Cloud Run invocation is a one-time owner-managed setting; app endpoints still require Firebase bearer tokens.
