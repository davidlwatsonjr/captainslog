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
import { shortcutLink, initialDraft, requestsAutoLog, resolveCalendar } from "./domain.ts";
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

test("query parameters override shortcut and account defaults, with bounded plain text", () => {
  const shortcut = { id: "a", title: "Old title", defaultDurationMinutes: 30, calendarId: "old", order: 0, autoLog: true };
  const draft = initialDraft("?entry=Walk+Dogs&shortcut=a&duration=15&location=Home&notes=Hello%0AWorld&calendar=Work&dateTime=2000-01-01", {defaultCalendarId: "primary", autoCaptureLocation: true}, [shortcut]);
  assert.equal(draft.title, "Walk Dogs");
  assert.equal(draft.duration, 15);
  assert.equal(draft.location, "Home");
  assert.equal(draft.notes, "Hello\nWorld");
  assert.equal(draft.calendarId, "Work");
  assert.notEqual(draft.dateTime, "2000-01-01");
});
test("only explicit confirm=true with a nonblank entry requests automatic logging", () => {
  assert.equal(requestsAutoLog("?entry=Walk&confirm=true"), true);
  for (const search of ["?entry=Walk&confirm", "?entry=Walk&confirm=false", "?confirm=true", "?entry=%20&confirm=true", "?entry=Walk&confirm=true&confirm=false"]) assert.equal(requestsAutoLog(search), false);
  assert.equal(new URL(shortcutLink({id:"a",title:"Walk",order:0,defaultDurationMinutes:0,autoLog:true}), "https://example.com").searchParams.get("confirm"), "true");
});
test("calendar resolution prefers ID and rejects ambiguous or unknown names", () => {
  const calendars = [{id:"primary",name:"Personal"},{id:"work",name:"Work"},{id:"other",name:"Work"}];
  assert.equal(resolveCalendar("work", calendars), "work");
  assert.equal(resolveCalendar("Personal", calendars), "primary");
  assert.equal(resolveCalendar("Work", calendars), null);
  assert.equal(resolveCalendar("Missing", calendars), null);
});
test("duration is bounded and invalid query values fall back to shortcut duration", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const shortcuts = [{id:"a",title:"Walk",order:0,defaultDurationMinutes:15}];
  assert.equal(initialDraft("?entry=Walk&duration=-5",settings,shortcuts).duration,0);
  assert.equal(initialDraft("?entry=Walk&duration=10081",settings,shortcuts).duration,10080);
  assert.equal(initialDraft("?entry=Walk&duration=garbage&shortcut=a",settings,shortcuts).duration,15);
  assert.equal(initialDraft("?entry=Walk&duration=3.8",settings,shortcuts).duration,3);
});
test("notes are plain text even though Google Calendar accepts HTML", () => {
  const result = eventPayload(initialDraft("?entry=Walk&location=Home&notes=%3Cb%3EHi%3C%2Fb%3E%26", {defaultCalendarId:null,autoCaptureLocation:true}, []), "abc123");
  assert.equal(result.description, "&lt;b&gt;Hi&lt;/b&gt;&amp;");
  assert.equal(result.location, "Home");
});

test("relative offset adjusts the displayed date and event start, including across midnight", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 1, 15, 42);
  const earlier = initialDraft("?entry=Walk&offset=-120", settings, [], now);
  assert.equal(earlier.dateTime, "2026-12-21T23:15");
  assert.equal(new Date(eventPayload(earlier, "abc123").start.dateTime).getTime(), new Date(2026, 11, 21, 23, 15).getTime());
  assert.equal(initialDraft("?entry=Walk&offset=30", settings, [], now).dateTime, "2026-12-22T01:45");
});

test("shortcut offset defaults and explicit overrides, including zero, are bounded and backward compatible", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 12, 0);
  const shortcuts = [{id:"a",title:"Walk",order:0,defaultDurationMinutes:15,defaultOffsetMinutes:-30}];
  const link = shortcutLink(shortcuts[0]);
  const time = (query: string) => initialDraft(link + query, settings, shortcuts, now).dateTime;
  assert.equal(time(""), "2026-12-22T11:30");
  assert.equal(time("&offset=0"), "2026-12-22T12:00");
  assert.equal(time("&offset=30.9"), "2026-12-22T12:30");
  assert.equal(time("&offset=-1.9"), "2026-12-22T11:59");
  assert.equal(time("&offset=bogus"), "2026-12-22T11:30");
  assert.equal(time("&offset="), "2026-12-22T11:30");
  assert.equal(time("&offset=10081"), "2026-12-29T12:00");
  assert.equal(time("&offset=-10081"), "2026-12-15T12:00");
  assert.equal(initialDraft(link, settings, [], now).dateTime, "2026-12-22T12:00");
});

test("offset uses elapsed minutes across DST and preserves the correct instant through submission", () => {
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const settings = {defaultCalendarId:null,autoCaptureLocation:true};
    const draft = initialDraft("?entry=Walk&offset=60&confirm=true", settings, [], new Date("2026-11-01T01:15:00-04:00"));
    assert.equal(draft.dateTime, "2026-11-01T01:15");
    assert.equal(eventPayload(draft, "abc123").start.dateTime, "2026-11-01T01:15:00-05:00");
    assert.equal(eventPayload({...draft,dateTime:"2026-11-01T03:00"}, "abc123").start.dateTime,"2026-11-01T03:00:00-05:00");
    const spring = initialDraft("?entry=Walk&offset=60", settings, [], new Date("2026-03-08T01:30:00-05:00"));
    assert.equal(spring.dateTime, "2026-03-08T03:30");
  } finally {
    if (originalTZ === undefined) delete process.env.TZ; else process.env.TZ = originalTZ;
  }
});
