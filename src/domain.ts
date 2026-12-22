export type Settings = {
  defaultCalendarId: string | null;
  autoCaptureLocation: boolean;
};
export type Shortcut = {
  id: string;
  title: string;
  defaultDurationMinutes: number;
  calendarId?: string;
  order: number;
};
export type Draft = {
  title: string;
  calendarId: string;
  dateTime: string;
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
    start = new Date(draft.dateTime);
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
    description: draft.notes.trim() || undefined,
    location: draft.location.trim() || undefined,
    start: { dateTime: localISO(start) },
    end: { dateTime: localISO(end) },
    ...(draft.duration === 0 ? { endTimeUnspecified: true } : {}),
  };
}
export function shortcutLink(s: Shortcut) {
  return (
    "/log?entry=" +
    encodeURIComponent(s.title) +
    "&shortcut=" +
    encodeURIComponent(s.id)
  );
}
export function initialDraft(
  search: string,
  settings: Settings,
  shortcuts: Shortcut[],
): Draft {
  const params = new URLSearchParams(search),
    title = (params.get("entry") ?? "").trim().slice(0, 200);
  const shortcut = shortcuts.find((s) => s.id === params.get("shortcut"));
  return {
    title,
    calendarId: shortcut?.calendarId || settings.defaultCalendarId || "primary",
    duration: shortcut?.defaultDurationMinutes ?? 0,
    dateTime: localInput(),
    location: "",
    notes: "",
  };
}
