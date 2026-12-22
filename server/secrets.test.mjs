import test from "node:test";
import assert from "node:assert/strict";
import { parseSecrets } from "./secrets.mjs";

const key = Buffer.alloc(32, 7);
const fixture = `# Runtime credentials\r\ncalendar-oauth-client-secret="test-value=with-padding"\r\ncalendar-token-encryption-key=${key.toString("base64")}\r\n`;

test("reads a CRLF .env bundle with hyphenated keys and preserves equals signs", () => {
  const credentials = parseSecrets(fixture);
  assert.equal(credentials.googleClientSecret, "test-value=with-padding");
  assert.deepEqual(credentials.encryptionKey, key);
});

test("fails closed when the bundle or either credential is missing", () => {
  for (const value of [undefined, "", "calendar-oauth-client-secret=test", `calendar-token-encryption-key=${key.toString("base64")}`])
    assert.throws(() => parseSecrets(value), /Missing required/);
});

test("rejects malformed and wrong-length encryption keys without revealing credentials", () => {
  for (const value of ["sensitive-invalid-key", key.toString("base64") + "!", Buffer.alloc(31).toString("base64")]) {
    assert.throws(
      () => parseSecrets(`calendar-oauth-client-secret=private-test-value\ncalendar-token-encryption-key=${value}`),
      { message: "calendar-token-encryption-key must be base64 for exactly 32 bytes" },
    );
  }
});
