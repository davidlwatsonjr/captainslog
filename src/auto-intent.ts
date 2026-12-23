import { requestsAutoLog, shortcutLink, type Shortcut } from "./domain.ts";

// Dashboard gestures retain a short-lived, one-use, account-bound intent.
// Explicit confirmed deep links are also supported; referrers are only a heuristic.
let pending: { token: string; uid: string; search: string; expires: number } | undefined;

export function armShortcutIntent(uid: string, shortcut: Shortcut) {
  if (shortcut.autoLog !== true) return undefined;
  const token = crypto.randomUUID();
  pending = { token, uid, search: shortcutLink(shortcut).slice("/log".length), expires: Date.now() + 30_000 };
  return token;
}

export function shouldArmAuto(input: {
  search: string; uid: string; token?: string; consumed: boolean; topLevel: boolean;
  navigationType: string; shortcuts: Shortcut[]; trustedSource: boolean;
}) {
  const intent = pending;
  pending = undefined;
  if (input.consumed || !input.topLevel || new URLSearchParams(input.search).has("oauth")) return false;
  if (input.token !== undefined) {
    // Do not fall back to URL confirmation for a stale or forged dashboard intent.
    if (!intent || input.navigationType !== "PUSH" || intent.expires < Date.now() ||
        input.token !== intent.token || input.uid !== intent.uid || input.search !== intent.search) return false;
    return input.shortcuts.some(s => s.autoLog === true && shortcutLink(s).slice("/log".length) === input.search);
  }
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
