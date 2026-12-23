import test from "node:test";
import assert from "node:assert/strict";
import { dayBounds, shiftDay, eventDetails, createReviewCache, safeCalendarLink } from "./review-domain.ts";

test("local day navigation crosses month/year and DST without using elapsed 24-hour increments", () => {
  const old = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    assert.deepEqual(dayBounds("2026-03-08"), { timeMin: "2026-03-08T05:00:00.000Z", timeMax: "2026-03-09T04:00:00.000Z" });
    assert.deepEqual(dayBounds("2026-11-01"), { timeMin: "2026-11-01T04:00:00.000Z", timeMax: "2026-11-02T05:00:00.000Z" });
    assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
    assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
    assert.equal(dayBounds("2026-02-30"), null);
  } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
});

test("event metadata handles exclusive all-day ends, DST durations and unspecified ends", () => {
  const timed = eventDetails({ id: "1", start: { dateTime: "2026-03-08T01:30:00-05:00" }, end: { dateTime: "2026-03-08T03:30:00-04:00" } });
  assert.equal(timed.duration, "1 hr");
  const allDay = eventDetails({ id: "2", start: { date: "2026-12-22" }, end: { date: "2026-12-24" } });
  assert.equal(allDay.duration, "2 days");
  assert.equal(allDay.time, "All day");
  assert.match(allDay.date, /22/);
  assert.match(allDay.date, /23/);
  assert.doesNotMatch(allDay.date, /24,/);
  assert.equal(eventDetails({ id: "3", start: { dateTime: "2026-12-22T12:00:00Z" }, endTimeUnspecified: true }).duration, "End time unspecified");
  assert.equal(eventDetails({ id: "4" }).time, "Time unavailable");
});

test("review cache deduplicates requests, expires entries and drops old responses after a clear", async () => {
  let now = 0, calls = 0;
  const cache = createReviewCache<string>(60, 2, () => now);
  const loader = async () => String(++calls);
  assert.deepEqual(await Promise.all([cache.load("a", loader), cache.load("a", loader)]), ["1", "1"]);
  assert.equal(cache.read("a"), "1");
  await cache.load("b", loader);
  assert.equal(await cache.load("a", loader), "1");
  await cache.load("c", loader);
  assert.equal(cache.read("b"), undefined);
  now = 61;
  assert.equal(await cache.load("a", loader), "4");
  let finish!: (value: string) => void;
  const pending = cache.load("q", () => new Promise(resolve => { finish = resolve; }));
  cache.clear();
  finish("old");
  await pending;
  assert.equal(cache.read("q"), undefined);
  assert.equal(cache.read("a"), undefined);
});

test("only HTTPS Google Calendar links are exposed", () => {
  assert.equal(safeCalendarLink("https://calendar.google.com/calendar/event?eid=abc"), "https://calendar.google.com/calendar/event?eid=abc");
  for (const url of ["javascript:alert(1)", "https://calendar.google.com.evil.test/calendar/event", "http://calendar.google.com/calendar/event", "https://calendar.google.com@evil.test/calendar/event"]) assert.equal(safeCalendarLink(url), undefined);
});
