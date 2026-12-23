export type Settings = {
  defaultCalendarId: string | null;
  autoCaptureLocation: boolean;
};
export type Shortcut = {
  id: string;
  title: string;
  defaultDurationMinutes: number;
  defaultOffsetMinutes?: number;
  calendarId?: string;
  order: number;
  autoLog?: boolean;
};
export type Draft = {
  title: string;
  calendarId: string;
  calendarNameLookup?: boolean;
  dateTime: string;
  dateTimeInstant?: number;
  // Only automatic drafts have a fixed completion instant (form-open time).
  automaticEndInstant?: number;
  duration: number;
  location: string;
  notes: string;
};
export type Calendar = { id: string; name: string };
export const defaultSettings: Settings = {
  defaultCalendarId: null,
  autoCaptureLocation: true,
};
export const SCOPES = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];
const pad = (n: number) => String(n).padStart(2, "0");
export function localInput(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
export function localISO(date: Date) {
  const offset = -date.getTimezoneOffset();
  return `${localInput(date)}:${pad(date.getSeconds())}${offset >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}
export function eventPayload(draft: Draft, id: string) {
  const title = draft.title.trim(),
    initial = new Date(draft.dateTimeInstant ?? NaN),
    start = !Number.isNaN(initial.getTime()) && localInput(initial) === draft.dateTime
      ? initial : new Date(draft.dateTime);
  if (!title || title.length > 200)
    throw new Error("Enter a title of 1–200 characters.");
  if (!draft.calendarId) throw new Error("Choose a calendar.");
  if (Number.isNaN(start.getTime()) || localInput(start) !== draft.dateTime)
    throw new Error("Choose a valid local date and time.");
  if (
    !Number.isSafeInteger(draft.duration) ||
    draft.duration < 0 ||
    draft.duration > 10080
  )
    throw new Error("Enter a duration from 0 to 10,080 minutes.");
  const end = new Date(start.getTime() + draft.duration * 60_000);
  return {
    id,
    summary: title,
    description: plainText(draft.notes, NOTES_LIMIT).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") || undefined,
    location: plainText(draft.location, LOCATION_LIMIT) || undefined,
    start: { dateTime: localISO(start) },
    end: { dateTime: localISO(end) },
    ...(draft.duration === 0 ? { endTimeUnspecified: true } : {}),
  };
}
export const OFFSET_LIMIT = 10080;
export const LOCATION_LIMIT = 1000;
export const NOTES_LIMIT = 4000;
export function plainText(value: string, limit: number) {
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim().slice(0, limit).replace(/[\uD800-\uDBFF]$/, "");
}
// Explicit URL confirmation is a product feature, not proof of navigation origin.
export function requestsAutoLog(search: string) {
  const p = new URLSearchParams(search);
  return p.getAll("confirm").length === 1 && p.get("confirm") === "true" &&
    p.getAll("entry").length === 1 && !!plainText(p.get("entry") ?? "", 200);
}
export function resolveCalendar(value: string, calendars: Calendar[], allowName = true) {
  if (calendars.some(c => c.id === value)) return value;
  if (!allowName) return null;
  const matches = calendars.filter(c => c.name === value);
  return matches.length === 1 ? matches[0].id : null;
}
export function shortcutLink(s: Shortcut) {
  return (
    "/log?entry=" +
    encodeURIComponent(s.title) +
    "&shortcut=" +
    encodeURIComponent(s.id) + (s.autoLog === true ? "&confirm=true" : "")
  );
}
export function initialDraft(
  search: string,
  settings: Settings,
  shortcuts: Shortcut[],
  now = new Date(),
): Draft {
  const params = new URLSearchParams(search),
    title = plainText(params.get("entry") ?? "", 200);
  const shortcut = shortcuts.find((s) => s.id === params.get("shortcut"));
  const rawDuration = params.get("duration");
  const requestedDuration = rawDuration !== null && rawDuration.trim() !== "" ? Number(rawDuration) : NaN;
  const duration = Number.isFinite(requestedDuration) ? Math.max(0, Math.min(10080, Math.trunc(requestedDuration))) : shortcut?.defaultDurationMinutes ?? 0;
  const rawOffset = params.get("offset");
  const offset = rawOffset !== null && rawOffset.trim() !== "" ? Number(rawOffset) : NaN;
  // A valid URL offset (including zero) is explicit. Saved zero is the
  // shortcut editor's default, so only nonzero preset offsets are explicit.
  const presetOffset = shortcut?.defaultOffsetMinutes ?? 0;
  const explicitOffset = Number.isFinite(offset)
    ? Math.max(-OFFSET_LIMIT, Math.min(OFFSET_LIMIT, Math.trunc(offset)))
    : presetOffset || undefined;
  const openedAt = Math.floor(now.getTime() / 60_000) * 60_000;
  const start = new Date(openedAt + (explicitOffset ?? -duration) * 60_000);
  return {
    title,
    calendarId: params.has("calendar") ? plainText(params.get("calendar") ?? "", 1024) : shortcut?.calendarId || settings.defaultCalendarId || "primary",
    calendarNameLookup: params.has("calendar"),
    duration,
    dateTime: localInput(start),
    dateTimeInstant: start.getTime(),
    ...(explicitOffset === undefined ? { automaticEndInstant: openedAt } : {}),
    location: plainText(params.get("location") ?? "", LOCATION_LIMIT),
    notes: plainText(params.get("notes") ?? "", NOTES_LIMIT),
  };
}

// All form edits share the same transition, including the draft saved for
// OAuth reconnect and auto-log review. Legacy drafts without an anchor keep
// their resolved start time rather than being recalculated after an upgrade.
export function updateDraft<K extends keyof Draft>(draft: Draft, key: K, value: Draft[K]): Draft {
  const next = { ...draft, [key]: value };
  if (key === "calendarId") next.calendarNameLookup = false;
  if (key === "dateTime") {
    next.dateTimeInstant = undefined;
    next.automaticEndInstant = undefined;
  } else if (key === "duration" && next.automaticEndInstant !== undefined &&
      Number.isSafeInteger(next.duration) && next.duration >= 0 && next.duration <= 10080) {
    const start = new Date(next.automaticEndInstant - next.duration * 60_000);
    next.dateTime = localInput(start);
    next.dateTimeInstant = start.getTime();
  }
  return next;
}
