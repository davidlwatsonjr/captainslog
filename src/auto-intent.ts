import { requestsAutoLog } from "./domain.ts";

// History claims and receipts are account-scoped; never arm them again.
export function shouldArmAuto(input: {
  search: string; consumed: boolean; topLevel: boolean; trustedSource: boolean; savedAuto: boolean;
}) {
  if (input.consumed || !input.topLevel) return false;
  const params = new URLSearchParams(input.search);
  if (params.has("oauth")) return params.get("oauth") === "connected" && input.savedAuto;
  return input.trustedSource && requestsAutoLog(input.search);
}
export function autoLogDecision(input: {
  armed: boolean; started: boolean; success: boolean; busy: boolean; visible: boolean;
  error: boolean; needsConnect: boolean; selectedCalendar: boolean; validShortcut: boolean; gpsReady: boolean;
}) {
  if (!input.armed || input.started || input.success || input.busy || !input.visible) return "wait";
  if (input.error) return input.needsConnect ? "wait" : "review";
  if (!input.selectedCalendar) return "calendar";
  if (!input.validShortcut) return "shortcut";
  return input.gpsReady ? "submit" : "wait";
}
