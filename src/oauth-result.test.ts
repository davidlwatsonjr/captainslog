import test from "node:test";
import assert from "node:assert/strict";
import { calendarConnectionError } from "./oauth-result.ts";
test("missing granular permissions produces actionable guidance rather than a generic reconnect loop", () => {
  assert.match(calendarConnectionError("?oauth=failed&oauthReason=missing_calendar_permissions"), /both Calendar permissions/);
  assert.match(calendarConnectionError("?oauth=failed&oauthReason=ticket_completion_failed"), /completion/);
  assert.equal(calendarConnectionError("?oauth=connected"), "");
  assert.doesNotMatch(calendarConnectionError("?oauth=failed&oauthReason=untrusted-secret"), /untrusted-secret/);
});
