export function recentSignIn(authTime, now = Math.floor(Date.now() / 1000)) {
  return Number.isFinite(authTime) && authTime <= now && now - authTime <= 300;
}

// Steps are retryable. Never remove the sign-in account before data cleanup.
export async function deleteAccount(uid, ops) {
  await ops.block(uid);
  await ops.revoke(uid);
  await ops.purge(uid);
  await ops.removeAuth(uid);
  await ops.expireMarker(uid);
}
