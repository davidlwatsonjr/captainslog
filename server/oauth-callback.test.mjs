import { test } from "node:test";
import assert from "node:assert/strict";
import { authorizeCalendar, oauthDiagnostic } from "./oauth-flow.mjs";

const scopes = ["https://www.googleapis.com/auth/calendar.calendarlist.readonly", "https://www.googleapis.com/auth/calendar.events"];
const pending = { nonce: "expected", verifier: "verifier" };
const tokens = { id_token: "test-id-token", refresh_token: "test-refresh-token", access_token: "test-access-token", scope: "openid " + scopes.join(" ") };
const client = (override = {}, identity = { sub: "google-user", nonce: "expected" }) => ({
  getToken: async options => {
    assert.deepEqual(options, { code: "test-code", codeVerifier: "verifier" });
    return { tokens: { ...tokens, ...override } };
  },
  verifyIdToken: async options => {
    assert.deepEqual(options, { idToken: "test-id-token", audience: "test-client" });
    return { getPayload: () => identity };
  },
});
const authorize = c => authorizeCalendar(c, "test-code", pending, scopes, "test-client");
test("successful Google consent returns a verified, exact Calendar grant", async () => {
  assert.deepEqual(await authorize(client()), { refreshToken: tokens.refresh_token, googleId: "google-user", scope: tokens.scope });
});
test("granular consent, old broader grants, missing refresh token and nonce mismatch have distinct failure codes", async () => {
  for (const [c, expected] of [
    [client({ scope: "openid " + scopes[0] }), "missing_calendar_permissions"],
    [client({ scope: tokens.scope + " https://www.googleapis.com/auth/calendar.readonly" }), "excess_calendar_permissions"],
    [client({ refresh_token: undefined }), "missing_refresh_token"],
    [client({ id_token: undefined }), "missing_identity_token"],
    [client({}, { sub: "google-user", nonce: "wrong" }), "identity_mismatch"],
  ]) {
    await assert.rejects(authorize(c), e => oauthDiagnostic(e, "callback").reason === expected);
  }
});
test("Google token exchange failure never leaks raw errors, tokens or client secret", async () => {
  const c = client();
  c.getToken = async () => { throw { response: { data: { error: "invalid_client", error_description: "secret-value" } }, config: { data: "secret-value" }, message: "secret-value" }; };
  await assert.rejects(authorize(c), e => {
    assert.deepEqual(oauthDiagnostic(e, "callback"), { event: "calendar_oauth_failure", phase: "callback", reason: "token_exchange_failed", providerError: "invalid_client" });
    assert.ok(!JSON.stringify(oauthDiagnostic(e, "callback")).includes("secret-value"));
    return true;
  });
});
