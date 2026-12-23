import { shortcutLink, type Shortcut } from "./domain.ts";

// A URL or browser history state cannot authorize a write. Only a deliberate
// dashboard gesture creates a short-lived, one-use, in-memory intent.
let pending: { token: string; uid: string; search: string; expires: number } | undefined;

export function armShortcutIntent(uid: string, shortcut: Shortcut) {
  if (shortcut.autoLog !== true) return undefined;
  const token = crypto.randomUUID();
  pending = { token, uid, search: shortcutLink(shortcut).slice("/log".length), expires: Date.now() + 30_000 };
  return token;
}

export function shouldArmAuto(input: {
  search: string; uid: string; token?: string; consumed: boolean; topLevel: boolean;
  navigationType: string; shortcuts: Shortcut[];
}) {
  const intent = pending;
  pending = undefined;
  if (!intent || input.consumed || !input.topLevel || input.navigationType !== "PUSH" ||
      intent.expires < Date.now() || input.token !== intent.token || input.uid !== intent.uid ||
      input.search !== intent.search) return false;
  return input.shortcuts.some(s => s.autoLog === true && shortcutLink(s).slice("/log".length) === input.search);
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
