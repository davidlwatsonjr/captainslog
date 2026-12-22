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
  const duration = rawDuration !== null && rawDuration.trim() !== "" ? Number(rawDuration) : NaN;
  const rawOffset = params.get("offset");
  const offset = rawOffset !== null && rawOffset.trim() !== "" ? Number(rawOffset) : NaN;
  const offsetMinutes = Number.isFinite(offset)
    ? Math.max(-OFFSET_LIMIT, Math.min(OFFSET_LIMIT, Math.trunc(offset)))
    : shortcut?.defaultOffsetMinutes ?? 0;
  const start = new Date(Math.floor(now.getTime() / 60_000) * 60_000 + offsetMinutes * 60_000);
  return {
    title,
    calendarId: params.has("calendar") ? plainText(params.get("calendar") ?? "", 1024) : shortcut?.calendarId || settings.defaultCalendarId || "primary",
    calendarNameLookup: params.has("calendar"),
    duration: Number.isFinite(duration) ? Math.max(0, Math.min(10080, Math.trunc(duration))) : shortcut?.defaultDurationMinutes ?? 0,
    dateTime: localInput(start),
    dateTimeInstant: start.getTime(),
    location: plainText(params.get("location") ?? "", LOCATION_LIMIT),
    notes: plainText(params.get("notes") ?? "", NOTES_LIMIT),
  };
}
