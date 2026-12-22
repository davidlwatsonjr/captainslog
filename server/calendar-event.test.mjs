import test from "node:test";
import assert from "node:assert/strict";
import { calendarEventBody } from "./calendar-event.mjs";

const instant = {
  id: "abc123", summary: "Installed Captain's Log App",
  start: { dateTime: "2026-12-22T15:54:00-05:00" },
  end: { dateTime: "2026-12-22T15:54:00-05:00" },
  endTimeUnspecified: true,
};

test("title-only instant log sends a nonempty Calendar interval without changing its timestamp", () => {
  const body = calendarEventBody(instant);
  assert.equal(body.start.dateTime, instant.start.dateTime);
  assert.equal(Date.parse(body.end.dateTime) - Date.parse(body.start.dateTime), 60_000);
  assert.equal(body.endTimeUnspecified, false);
  assert.equal(body.id, instant.id);
  assert.equal(body.summary, instant.summary);
  assert.equal(body.location, undefined);
  assert.equal(body.description, undefined);
});
test("timed log preserves requested interval and optional fields", () => {
  const event = { ...instant, end: { dateTime: "2026-12-22T16:24:00-05:00" }, endTimeUnspecified: false, description: "note", location: "place" };
  assert.deepEqual(calendarEventBody(event), event);
});
test("invalid or reversed intervals and equal explicitly timed intervals are refused", () => {
  assert.equal(calendarEventBody({ ...instant, end: { dateTime: "invalid" } }), null);
  assert.equal(calendarEventBody({ ...instant, end: { dateTime: "2026-12-22T15:53:00-05:00" } }), null);
  assert.equal(calendarEventBody({ ...instant, endTimeUnspecified: false }), null);
});

test("instant log sends exactly the payload of a successful one-minute log", () => {
  const timed = { ...instant, end: { dateTime: "2026-12-22T15:55:00-05:00" }, endTimeUnspecified: false };
  assert.deepEqual(calendarEventBody(instant), calendarEventBody(timed));
});
test("instant compatibility end preserves offset across midnight and fractional seconds", () => {
  const dateTime = "2026-12-22T23:59:30.250+05:30";
  const body = calendarEventBody({ ...instant, start: { dateTime }, end: { dateTime } });
  assert.equal(body.end.dateTime, "2026-12-23T00:00:30.250+05:30");
  assert.equal(Date.parse(body.end.dateTime) - Date.parse(dateTime), 60_000);
});
