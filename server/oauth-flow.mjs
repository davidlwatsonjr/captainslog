// Verify provider identity independently from the application account.
export function validIdentity(identity, pending, tokenScopes, requiredScopes) {
  return Boolean(
    typeof identity?.sub === "string" &&
    identity.sub &&
    identity.nonce === pending.nonce &&
    requiredScopes.every((scope) => new Set(tokenScopes.split(" ")).has(scope)),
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
