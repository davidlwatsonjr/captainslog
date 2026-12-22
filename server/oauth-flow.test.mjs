import { test } from "node:test";
import assert from "node:assert/strict";
import { validIdentity, canComplete } from "./oauth-flow.mjs";
test("separate Calendar identity is valid only with nonce and required grants", () => {
  const pending = { uid: "email-only-app-user", nonce: "nonce" };
  assert.equal(
    validIdentity(
      { sub: "external-google-account", nonce: "nonce" },
      pending,
      "scope-a scope-b",
      ["scope-a", "scope-b"],
    ),
    true,
  );
  assert.equal(
    validIdentity(
      { sub: "external-google-account", nonce: "wrong" },
      pending,
      "scope-a scope-b",
      ["scope-a"],
    ),
    false,
  );
  assert.equal(
    validIdentity(
      { sub: "external-google-account", nonce: "nonce" },
      pending,
      "scope-a",
      ["scope-a", "scope-b"],
    ),
    false,
  );
});
test("completion must belong to the initiating UID and must not be expired", () => {
  const pending = {
    kind: "completion",
    uid: "user-a",
    refreshToken: "encrypted",
    expiresAt: { toMillis: () => 1000 },
  };
  assert.equal(canComplete(pending, "user-a", 999), true);
  assert.equal(canComplete(pending, "user-b", 999), false);
  assert.equal(canComplete(pending, "user-a", 1000), false);
  assert.equal(
    canComplete({ ...pending, kind: "start" }, "user-a", 999),
    false,
  );
});
test("Calendar permission migration requires exactly the current Calendar scopes", async () => {
  const { currentCalendarGrant } = await import("./oauth-flow.mjs");
  const scopes = ["https://www.googleapis.com/auth/calendar.calendarlist.readonly", "https://www.googleapis.com/auth/calendar.events"];
  assert.equal(currentCalendarGrant("openid " + scopes.join(" "), scopes), true);
  assert.equal(currentCalendarGrant(undefined, scopes), false);
  assert.equal(currentCalendarGrant(scopes.join(" ") + " https://www.googleapis.com/auth/calendar.readonly", scopes), false);
  assert.equal(currentCalendarGrant(scopes[0], scopes), false);
});
