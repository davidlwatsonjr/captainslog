import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { seal, open } from "./crypto.mjs";
test("token is encrypted and bound to the owner and rejects tampering", () => {
  const key = randomBytes(32),
    token = "secret-refresh-token";
  const encrypted = seal(token, "user-a", key);
  assert.ok(!encrypted.includes(token));
  assert.equal(open(encrypted, "user-a", key), token);
  assert.throws(() => open(encrypted, "user-b", key));
  assert.throws(() => open(encrypted, "user-a", randomBytes(32)));
  const changed = Buffer.from(encrypted, "base64url");
  changed[changed.length - 1] ^= 1;
  assert.throws(() => open(changed.toString("base64url"), "user-a", key));
});
