import test from "node:test";
import assert from "node:assert/strict";
import { deleteAccount, recentSignIn } from "./account-deletion.mjs";

test("account deletion requires a fresh sign-in", () => {
  assert.equal(recentSignIn(1000, 1299), true);
  assert.equal(recentSignIn(1000, 1301), false);
  assert.equal(recentSignIn(undefined, 1299), false);
  assert.equal(recentSignIn(1300, 1299), false);
});

test("deletion disables writes, revokes grants, purges data then removes auth", async () => {
  const calls = [];
  const ops = Object.fromEntries(["block", "revoke", "purge", "removeAuth", "expireMarker"].map(name => [name, async uid => calls.push([name, uid])]));
  await deleteAccount("alice", ops);
  assert.deepEqual(calls, ["block", "revoke", "purge", "removeAuth", "expireMarker"].map(name => [name,"alice"]));
});

test("failed revocation leaves a retryable account and blocks writes", async () => {
  const calls = [];
  const ops = Object.fromEntries(["block", "revoke", "purge", "removeAuth", "expireMarker"].map(name => [name, async () => {
    calls.push(name); if (name === "revoke") throw new Error("unavailable");
  }]));
  await assert.rejects(() => deleteAccount("alice", ops));
  assert.deepEqual(calls, ["block", "revoke"]);
});
