import test from "node:test";
import assert from "node:assert/strict";
import { eventPayload } from "./domain.ts";
test("instant log has equal start/end, unknown duration, and no blank notes or location", () => {
  const result = eventPayload(
    {
      title: "Walk Dogs",
      calendarId: "primary",
      dateTime: "2026-12-22T10:35",
      duration: 0,
      notes: "",
      location: "",
    },
    "abc123",
  );
  assert.equal(result.summary, "Walk Dogs");
  assert.equal(result.start.dateTime, result.end.dateTime);
  assert.equal(result.endTimeUnspecified, true);
  assert.equal(result.description, undefined);
  assert.equal(result.location, undefined);
  assert.equal(result.id, "abc123");
});
test("duration is elapsed minutes and invalid date/time is rejected", () => {
  const d = {
    title: "Lunch",
    calendarId: "work",
    dateTime: "2026-12-22T12:00",
    duration: 30,
    notes: " a ",
    location: " home ",
  };
  const result = eventPayload(d, "abc123");
  assert.equal(
    new Date(result.end.dateTime).getTime() -
      new Date(result.start.dateTime).getTime(),
    1800000,
  );
  assert.equal(result.description, "a");
  assert.throws(() => eventPayload({ ...d, duration: -1 }, "abc123"));
  assert.throws(() => eventPayload({ ...d, dateTime: "invalid" }, "abc123"));
});
import { shortcutLink, initialDraft } from "./domain.ts";
test("shortcut link preserves title and identity; defaults are resolved from the signed-in user only", () => {
  const shortcut = {
    id: "a",
    title: "Walk Dogs & Cats",
    defaultDurationMinutes: 15,
    calendarId: "pets",
    order: 0,
  };
  const url = new URL(shortcutLink(shortcut), "https://example.com");
  assert.equal(url.searchParams.get("entry"), shortcut.title);
  assert.equal(url.searchParams.get("shortcut"), "a");
  assert.equal(
    initialDraft(
      url.search,
      { defaultCalendarId: "work", autoCaptureLocation: true },
      [shortcut],
    ).calendarId,
    "pets",
  );
  assert.equal(
    initialDraft(
      url.search,
      { defaultCalendarId: "work", autoCaptureLocation: true },
      [],
    ).calendarId,
    "work",
  );
  assert.equal(
    initialDraft(
      url.search,
      { defaultCalendarId: "work", autoCaptureLocation: true },
      [],
    ).title,
    shortcut.title,
  );
  assert.equal(
    initialDraft(
      url.search,
      { defaultCalendarId: null, autoCaptureLocation: true },
      [shortcut],
    ).duration,
    15,
  );
});
