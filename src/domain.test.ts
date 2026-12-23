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
import { shortcutLink, initialDraft, requestsAutoLog, resolveCalendar, updateDraft } from "./domain.ts";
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
test("copied links preserve opt-in confirmation and only exact explicit confirmation with a nonblank title requests auto-log", () => {
  const shortcut = {id:"a",title:"Walk",order:0,defaultDurationMinutes:0,autoLog:true};
  assert.equal(new URL(shortcutLink(shortcut), "https://example.com").searchParams.get("confirm"), "true");
  assert.equal(new URL(shortcutLink({...shortcut,autoLog:false}), "https://example.com").searchParams.has("confirm"),false);
  assert.equal(requestsAutoLog("?entry=Walk&confirm=true"),true);
  for (const search of ["?entry=Walk&confirm","?entry=Walk&confirm=false","?confirm=true","?entry=%20&confirm=true","?entry=Walk&confirm=true&confirm=false","?entry=Walk&entry=Other&confirm=true"]) assert.equal(requestsAutoLog(search),false);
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

test("duration-only logs default to a completed activity ending when the form opened", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 0, 5, 42);
  const draft = initialDraft("?entry=Walk&duration=10&confirm=true", settings, [], now);
  const event = eventPayload(draft, "abc123");
  assert.equal(draft.dateTime, "2026-12-21T23:55");
  assert.equal(new Date(event.end.dateTime).getTime(), new Date(2026, 11, 22, 0, 5).getTime());
  assert.equal(initialDraft("?entry=Walk", settings, [], now).dateTime, "2026-12-22T00:05");
});

test("changing duration moves only automatic starts; manually editing start time fixes it", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 20, 40, 42);
  let draft = initialDraft("?entry=Walk&duration=10", settings, [], now);
  draft = updateDraft(draft, "duration", 20);
  assert.equal(draft.dateTime, "2026-12-22T20:20");
  assert.equal(new Date(eventPayload(draft, "abc123").end.dateTime).getTime(), new Date(2026, 11, 22, 20, 40).getTime());
  draft = updateDraft(draft, "dateTime", "2026-12-22T20:00");
  draft = updateDraft(draft, "duration", 30);
  assert.equal(draft.dateTime, "2026-12-22T20:00");
  assert.equal(new Date(eventPayload(draft, "abc123").end.dateTime).getTime(), new Date(2026, 11, 22, 20, 30).getTime());
});

test("explicit URL offsets (including zero) and nonzero saved offsets stay fixed during duration edits", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 20, 40);
  const shortcuts = [
    {id:"a",title:"Walk",order:0,defaultDurationMinutes:10,defaultOffsetMinutes:0},
    {id:"b",title:"Walk",order:1,defaultDurationMinutes:10,defaultOffsetMinutes:-30},
  ];
  for (const [search, expected] of [
    ["?entry=Walk&offset=0&duration=10", "2026-12-22T20:40"],
    ["?entry=Walk&offset=60&duration=10", "2026-12-22T21:40"],
    ["?entry=Walk&offset=-15&duration=10", "2026-12-22T20:25"],
    ["?entry=Walk&shortcut=b", "2026-12-22T20:10"],
    ["?entry=Walk&shortcut=b&offset=0", "2026-12-22T20:40"],
  ]) {
    const draft = initialDraft(search, settings, shortcuts, now);
    assert.equal(draft.dateTime, expected);
    assert.equal(updateDraft(draft, "duration", 30).dateTime, expected);
  }
  for (const search of ["?entry=Walk&shortcut=a", "?entry=Walk&shortcut=a&offset=invalid", "?entry=Walk&shortcut=a&offset="]) {
    const draft = initialDraft(search, settings, shortcuts, now);
    assert.equal(draft.dateTime, "2026-12-22T20:30");
    assert.equal(updateDraft(draft, "duration", 30).dateTime, "2026-12-22T20:10");
  }
});

test("automatic start and explicit mode survive draft serialization, reconnect and retry", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 20, 40);
  const draft = initialDraft("?entry=Walk&duration=10", settings, [], now);
  const restored = JSON.parse(JSON.stringify(draft));
  assert.deepEqual(eventPayload(restored, "abc123"), eventPayload(draft, "abc123"));
  const edited = updateDraft(restored, "duration", 30);
  assert.equal(edited.dateTime, "2026-12-22T20:10");
  const manual = updateDraft(edited, "dateTime", "2026-12-22T19:00");
  assert.equal(updateDraft(JSON.parse(JSON.stringify(manual)), "duration", 10).dateTime, "2026-12-22T19:00");
  // A draft saved by an earlier release has no automatic anchor.
  const { automaticEndInstant: _legacy, ...legacy } = draft;
  assert.equal(updateDraft(legacy, "duration", 30).dateTime, "2026-12-22T20:30");
});

test("automatic elapsed-duration adjustment preserves the exact instant across both DST transitions", () => {
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const settings = {defaultCalendarId:null,autoCaptureLocation:true};
    const fall = initialDraft("?entry=Walk&duration=60", settings, [], new Date("2026-11-01T01:15:00-05:00"));
    const event = eventPayload(fall, "abc123");
    assert.equal(event.start.dateTime, "2026-11-01T01:15:00-04:00");
    assert.equal(event.end.dateTime, "2026-11-01T01:15:00-05:00");
    const changed = eventPayload(updateDraft(fall, "duration", 90), "abc123");
    assert.equal(changed.start.dateTime, "2026-11-01T00:45:00-04:00");
    assert.equal(changed.end.dateTime, event.end.dateTime);
    const spring = initialDraft("?entry=Walk&duration=60", settings, [], new Date("2026-03-08T03:30:00-04:00"));
    assert.equal(eventPayload(spring, "abc123").start.dateTime, "2026-03-08T01:30:00-05:00");
    assert.equal(eventPayload(spring, "abc123").end.dateTime, "2026-03-08T03:30:00-04:00");
  } finally {
    if (originalTZ === undefined) delete process.env.TZ; else process.env.TZ = originalTZ;
  }
});

test("invalid manual duration remains invalid without corrupting automatic timing", () => {
  const settings = {defaultCalendarId:null,autoCaptureLocation:true};
  const now = new Date(2026, 11, 22, 20, 40);
  const draft = initialDraft("?entry=Walk&duration=10", settings, [], now);
  const invalid = updateDraft(draft, "duration", -1);
  assert.equal(invalid.dateTime, draft.dateTime);
  assert.throws(() => eventPayload(invalid, "abc123"), /duration/);
  assert.equal(updateDraft(invalid, "duration", 0).dateTime, "2026-12-22T20:40");
});
