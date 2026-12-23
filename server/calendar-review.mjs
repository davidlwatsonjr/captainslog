// Keep Google requests read-only and expose only fields used by the app.
async function collect(request, path, query, map) {
  const items = [];
  let pageToken;
  do {
    if (pageToken) query.set("pageToken", pageToken);
    const page = await request(path + "?" + query);
    if (!page) return;
    for (const item of page.items ?? []) {
      const value = map(item);
      if (value) items.push(value);
    }
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items;
}

export function listCalendars(request, role) {
  return collect(request, "users/me/calendarList", new URLSearchParams({
    minAccessRole: role,
    maxResults: "250",
    fields: "nextPageToken,items(id,primary,summaryOverride,summary)",
  }), item => ({
    id: item.primary ? "primary" : item.id,
    name: item.summaryOverride || item.summary || "Untitled calendar",
  }));
}

const eventFields = ["id", "summary", "start", "end", "endTimeUnspecified", "location", "description", "htmlLink"];
const timestamp = value => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  Number.isFinite(Date.parse(value));
export async function listDailyEvents(request, data) {
  const { calendarId, timeMin, timeMax } = data ?? {};
  if (typeof calendarId !== "string" || !calendarId.trim() ||
      calendarId.length > 1024 || calendarId === "." || calendarId === ".." ||
      /[\x00-\x1f\x7f]/.test(calendarId) ||
      !timestamp(timeMin) || !timestamp(timeMax) ||
      Date.parse(timeMax) <= Date.parse(timeMin) ||
      Date.parse(timeMax) - Date.parse(timeMin) > 48 * 60 * 60 * 1000) {
    throw new RangeError("Choose a valid calendar and day.");
  }
  return collect(request, "calendars/" + encodeURIComponent(calendarId) + "/events", new URLSearchParams({
    timeMin, timeMax, singleEvents: "true", orderBy: "startTime",
    showDeleted: "false", maxResults: "250",
    fields: "nextPageToken,items(id,status,summary,start(date,dateTime),end(date,dateTime),endTimeUnspecified,location,description,htmlLink)",
  }), item => item.status === "cancelled" || !item.id ? null :
    Object.fromEntries(eventFields.filter(key => item[key] !== undefined).map(key => [key, item[key]])));
}
