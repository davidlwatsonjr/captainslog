import test from "node:test";
import assert from "node:assert/strict";
import { calendarErrorDiagnostic } from "./calendar-error.mjs";

test("Calendar error diagnostic retains the provider reason, not the message or event data", () => {
  const diagnostic = calendarErrorDiagnostic(400, {
    error: { code: 400, message: "private title or account", errors: [
      { reason: "timeRangeEmpty", message: "private location", location: "private calendar" },
    ] },
  }, "insert_event");
  assert.deepEqual(diagnostic, { event: "calendar_api_failure", operation: "insert_event", status: 400, reason: "timeRangeEmpty" });
});

test("unrecognized provider reasons and malformed payloads are never echoed", () => {
  for (const payload of [null, { error: { errors: [{ reason: "secret-value" }] } }]) {
    assert.deepEqual(calendarErrorDiagnostic(400, payload, "insert_event"), {
      event: "calendar_api_failure", operation: "insert_event", status: 400, reason: "unknown",
    });
  }
});
