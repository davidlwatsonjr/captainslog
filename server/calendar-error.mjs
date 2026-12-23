// Only provider-defined error identifiers may leave the response boundary.
// Never log response messages, raw bodies, request paths, timestamps, or IDs.
const reasons = new Set([
  "badRequest", "invalid", "invalidParameter", "required", "timeRangeEmpty",
  "invalidValue", "forbidden", "notFound", "authError", "insufficientPermissions",
  "rateLimitExceeded", "userRateLimitExceeded", "quotaExceeded", "usageLimits",
  "backendError", "internalError", "conditionNotMet", "duplicate",
  "calendarUsageLimitsExceeded", "forbiddenForNonOrganizer", "failedPrecondition",
]);
const operations = new Set(["insert_event", "get_event", "list_calendars", "list_events"]);
export function calendarErrorDiagnostic(status, payload, operation) {
  const errors = payload?.error?.errors;
  const reason = Array.isArray(errors)
    ? errors.find(item => reasons.has(item?.reason))?.reason : undefined;
  return {
    event: "calendar_api_failure",
    operation: operations.has(operation) ? operation : "unknown",
    status: Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502,
    reason: reason ?? "unknown",
  };
}
