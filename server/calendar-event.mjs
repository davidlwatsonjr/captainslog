export function calendarEventBody(event) {
  const start = Date.parse(event.start.dateTime);
  const end = Date.parse(event.end.dateTime);
  const instant = event.endTimeUnspecified === true;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start ||
      (end === start && !instant)) return null;
  // Encode instant logs as ordinary one-minute events, matching the working
  // Calendar insert request while keeping the exact recorded start.
  let endDateTime = event.end.dateTime;
  if (end === start) {
    // Preserve the start offset in the compatibility end, including midnight.
    const offset = event.start.dateTime.match(/([+-])(\d{2}):(\d{2})$/);
    const offsetMs = offset ? (offset[1] === "-" ? -1 : 1) *
      (Number(offset[2]) * 60 + Number(offset[3])) * 60_000 : 0;
    const compatibilityEnd = new Date(start + 60_000 + offsetMs);
    if (!Number.isFinite(compatibilityEnd.getTime())) return null;
    endDateTime = compatibilityEnd.toISOString().replace(/\.000Z$/, "Z")
      .replace(/Z$/, offset?.[0] ?? "Z");
  }
  return {
    id: event.id,
    summary: event.summary,
    description:
      typeof event.description === "string" ? event.description : undefined,
    location: typeof event.location === "string" ? event.location : undefined,
    start: { dateTime: event.start.dateTime },
    end: { dateTime: endDateTime },
    endTimeUnspecified: false,
  };
}
