import { test } from "node:test";
import assert from "node:assert/strict";
import { listCalendars, listDailyEvents } from "./calendar-review.mjs";

test("review lists readable calendars across all pages without changing the writer-only list", async () => {
  const request = async path => {
    const url = new URL(path, "https://example.test/");
    assert.equal(url.pathname, "/users/me/calendarList");
    assert.equal(url.searchParams.get("minAccessRole"), "reader");
    return url.searchParams.has("pageToken")
      ? { items: [{ id: "shared@example.test", summary: "Shared" }] }
      : { nextPageToken: "next", items: [{ id: "me@example.test", primary: true, summaryOverride: "Mine", summary: "Original" }] };
  };
  assert.deepEqual(await listCalendars(request, "reader"), [
    { id: "primary", name: "Mine" }, { id: "shared@example.test", name: "Shared" },
  ]);
  await listCalendars(async path => {
    assert.equal(new URL(path, "https://example.test/").searchParams.get("minAccessRole"), "writer");
    return { items: [] };
  }, "writer");
});

test("daily review reads expanded events for the exact selected interval, including pagination", async () => {
  const range = { calendarId: "logs/one@example.test", timeMin: "2026-03-08T05:00:00.000Z", timeMax: "2026-03-09T04:00:00.000Z" };
  const event = { id: "a", summary: "Walk", start: { dateTime: "2026-03-08T09:00:00-04:00" }, end: { dateTime: "2026-03-08T10:00:00-04:00" }, description: "First\nSecond", location: "Park", htmlLink: "https://calendar.google.com/calendar/event?eid=abc" };
  const allDay = { id: "b", start: { date: "2026-03-08" }, end: { date: "2026-03-09" } };
  let calls = 0;
  const result = await listDailyEvents(async path => {
    const url = new URL(path, "https://example.test/");
    assert.equal(url.pathname, "/calendars/logs%2Fone%40example.test/events");
    for (const [key, value] of Object.entries({ singleEvents: "true", orderBy: "startTime", timeMin: range.timeMin, timeMax: range.timeMax })) assert.equal(url.searchParams.get(key), value);
    calls++;
    if (calls === 1) return { items: [{ ...event, organizer: { email: "private@example.test" } }], nextPageToken: "more" };
    assert.equal(url.searchParams.get("pageToken"), "more");
    return { items: [allDay, { id: "cancelled", status: "cancelled" }] };
  }, range);
  assert.equal(calls, 2);
  assert.deepEqual(result, [event, allDay]);
});

test("invalid review ranges are rejected before accessing Calendar, and failed pages do not return partial results", async () => {
  const valid = { calendarId: "primary", timeMin: "2026-12-22T05:00:00.000Z", timeMax: "2026-12-23T05:00:00.000Z" };
  for (const data of [{ ...valid, calendarId: "" }, { ...valid, timeMax: valid.timeMin }, { ...valid, timeMax: "2027-01-01T00:00:00Z" }, { ...valid, timeMin: "2026-12-22" }]) {
    await assert.rejects(listDailyEvents(() => assert.fail("must not call Calendar"), data), RangeError);
  }
  let calls = 0;
  assert.equal(await listDailyEvents(async () => ++calls === 1 ? { items: [{ id: "a" }], nextPageToken: "more" } : undefined, valid), undefined);
});
