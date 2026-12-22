export function calendarEventBody(event) {
  const start = Date.parse(event.start.dateTime);
  const end = Date.parse(event.end.dateTime);
  const instant = event.endTimeUnspecified === true;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start ||
      (end === start && !instant)) return null;
  // Calendar requires a nonempty interval, even for an unspecified end.
  // Keep the exact recorded start and provide a one-minute compatibility end.
  const compatibilityEnd = end === start ? new Date(start + 60_000) : null;
  if (compatibilityEnd && !Number.isFinite(compatibilityEnd.getTime())) return null;
  return {
    id: event.id,
    summary: event.summary,
    description:
      typeof event.description === "string" ? event.description : undefined,
    location: typeof event.location === "string" ? event.location : undefined,
    start: { dateTime: event.start.dateTime },
    end: { dateTime: compatibilityEnd ? compatibilityEnd.toISOString() : event.end.dateTime },
    endTimeUnspecified: instant,
  };
}
