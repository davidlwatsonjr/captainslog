// Verify provider identity independently from the application account.
export function validIdentity(identity, pending, tokenScopes, requiredScopes) {
  return Boolean(
    typeof identity?.sub === "string" &&
    identity.sub &&
    typeof pending.nonce === "string" && pending.nonce &&
    identity.nonce === pending.nonce &&
    requiredScopes.every((scope) => new Set(tokenScopes.split(/\s+/)).has(scope)),
  );
}
// A pending Calendar connection cannot be attached until the same Firebase
// account that started authorization proves its identity after returning.
export function canComplete(pending, uid, now = Date.now()) {
  return Boolean(
    pending?.kind === "completion" &&
    pending.uid === uid &&
    typeof pending.refreshToken === "string" &&
    pending.expiresAt.toMillis() > now,
  );
}

// Accept identity scopes, but never use a grant with unnecessary Calendar access.
export function currentCalendarGrant(tokenScopes, requiredScopes) {
  if (typeof tokenScopes !== "string") return false;
  const granted = new Set(tokenScopes.split(/\s+/));
  return requiredScopes.every(scope => granted.has(scope)) &&
    [...granted].filter(scope => scope.startsWith("https://www.googleapis.com/auth/calendar"))
      .every(scope => requiredScopes.includes(scope));
}

// Fixed diagnostic vocabulary: never print raw provider errors, token payloads,
// request URLs, account identifiers, authorization codes or credentials.
const providerErrors = new Set([
  "invalid_client", "invalid_grant", "invalid_request", "invalid_scope",
  "unauthorized_client", "access_denied", "unsupported_grant_type",
  "server_error", "temporarily_unavailable",
]);
export class OAuthFailure extends Error {
  constructor(reason, providerError) {
    super(reason);
    this.reason = reason;
    this.providerError = providerErrors.has(providerError) ? providerError : undefined;
  }
}
export function oauthDiagnostic(error, phase, fallback = "callback_failed") {
  return {
    event: "calendar_oauth_failure",
    phase,
    reason: error instanceof OAuthFailure ? error.reason : fallback,
    ...(error instanceof OAuthFailure && error.providerError
      ? { providerError: error.providerError } : {}),
  };
}

export async function authorizeCalendar(client, code, pending, requiredScopes, audience) {
  let tokens;
  try {
    ({ tokens } = await client.getToken({ code, codeVerifier: pending.verifier }));
  } catch (error) {
    throw new OAuthFailure("token_exchange_failed", error?.response?.data?.error);
  }
  if (typeof tokens?.id_token !== "string" || !tokens.id_token)
    throw new OAuthFailure("missing_identity_token");
  if (typeof tokens.refresh_token !== "string" || !tokens.refresh_token)
    throw new OAuthFailure("missing_refresh_token");

  let identity;
  try {
    identity = (await client.verifyIdToken({ idToken: tokens.id_token, audience })).getPayload();
  } catch {
    throw new OAuthFailure("identity_verification_failed");
  }
  if (!validIdentity(identity, pending, "", []))
    throw new OAuthFailure("identity_mismatch");

  const granted = new Set(typeof tokens.scope === "string" ? tokens.scope.split(/\s+/) : []);
  if (!requiredScopes.every(scope => granted.has(scope)))
    throw new OAuthFailure("missing_calendar_permissions");
  if (!currentCalendarGrant(tokens.scope, requiredScopes))
    throw new OAuthFailure("excess_calendar_permissions");
  return { refreshToken: tokens.refresh_token, googleId: identity.sub, scope: tokens.scope };
}
