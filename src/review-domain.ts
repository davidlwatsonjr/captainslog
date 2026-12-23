export type EventTime = { date?: string; dateTime?: string };
export type ReviewEvent = {
  id: string;
  summary?: string;
  start?: EventTime;
  end?: EventTime;
  endTimeUnspecified?: boolean;
  location?: string;
  description?: string;
  htmlLink?: string;
};

export function todayKey(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function utcDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000")) return null;
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === day ? date : null;
}
export function shiftDay(day: string, step: number) {
  const date = utcDay(day);
  if (!date) return day;
  date.setUTCDate(date.getUTCDate() + step);
  const result = date.toISOString().slice(0, 10);
  return utcDay(result) ? result : day;
}
export function dayBounds(day: string) {
  if (!utcDay(day)) return null;
  const start = new Date(day + "T00:00:00");
  const end = new Date(shiftDay(day, 1) + "T00:00:00");
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || +end <= +start) return null;
  return { timeMin: start.toISOString(), timeMax: end.toISOString() };
}
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" });
const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
function duration(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return "Duration unavailable";
  if (ms > 0 && ms < 60_000) return "Under 1 min";
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return [hours ? hours + " hr" : "", minutes % 60 ? minutes % 60 + " min" : ""].filter(Boolean).join(" ") || "0 min";
}
export function eventDetails(event: ReviewEvent) {
  const startDay = event.start?.date && utcDay(event.start.date);
  if (startDay) {
    const endDay = event.end?.date && utcDay(event.end.date);
    const days = endDay ? (+endDay - +startDay) / 86_400_000 : 0;
    const inclusiveEnd = days > 1 ? utcDay(shiftDay(event.end!.date!, -1)) : null;
    return {
      date: dateOnly.format(startDay) + (inclusiveEnd ? " – " + dateOnly.format(inclusiveEnd) : ""),
      time: "All day", duration: days > 0 ? days + (days === 1 ? " day" : " days") : "Duration unavailable",
    };
  }
  const start = new Date(event.start?.dateTime ?? NaN), end = new Date(event.end?.dateTime ?? NaN);
  if (!Number.isFinite(+start)) return { date: "Date unavailable", time: "Time unavailable", duration: "Duration unavailable" };
  if (event.endTimeUnspecified || !Number.isFinite(+end)) return { date: fullDate.format(start), time: clock.format(start), duration: event.endTimeUnspecified ? "End time unspecified" : "Duration unavailable" };
  const differentDay = todayKey(start) !== todayKey(end);
  const timeFormat = start.getTimezoneOffset() !== end.getTimezoneOffset()
    ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" }) : clock;
  return {
    date: fullDate.format(start) + (differentDay ? " – " + fullDate.format(end) : ""),
    time: timeFormat.format(start) + " – " + timeFormat.format(end),
    duration: duration(+end - +start),
  };
}

export function safeCalendarLink(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        ["calendar.google.com", "www.google.com", "google.com"].includes(url.hostname) &&
        url.pathname.startsWith("/calendar/")) return url.href;
  } catch { /* invalid URL */ }
}

// View-scoped, bounded memory cache. No Calendar data in browser storage.
// Failed requests are never cached; a clear detaches old in-flight responses.
export function createReviewCache<T>(ttl = 60_000, limit = 14, now = Date.now) {
  const entries = new Map<string, { value: T; until: number }>();
  const pending = new Map<string, Promise<T>>();
  let generation = 0;
  function read(key: string) {
    const item = entries.get(key);
    if (!item) return;
    entries.delete(key);
    if (item.until <= now()) return;
    entries.set(key, item);
    return item.value;
  }
  return {
    read,
    load(key: string, loader: () => Promise<T>) {
      const cached = read(key);
      if (cached !== undefined) return Promise.resolve(cached);
      const existing = pending.get(key);
      if (existing) return existing;
      const current = generation;
      const promise = loader().then(value => {
        if (current === generation) {
          entries.set(key, { value, until: now() + ttl });
          while (entries.size > limit) entries.delete(entries.keys().next().value!);
        }
        return value;
      }).finally(() => { if (current === generation) pending.delete(key); });
      pending.set(key, promise);
      return promise;
    },
    clear() { generation++; entries.clear(); pending.clear(); },
  };
}
