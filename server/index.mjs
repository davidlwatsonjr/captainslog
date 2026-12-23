import express from "express";
import { randomBytes, createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { OAuth2Client } from "google-auth-library";
import { seal, open } from "./crypto.mjs";
import { shortcutManifest } from "./manifest.mjs";
import { authorizeCalendar, canComplete, currentCalendarGrant, OAuthFailure, oauthDiagnostic } from "./oauth-flow.mjs";
import { parseSecrets } from "./secrets.mjs";
import { listCalendars, listDailyEvents } from "./calendar-review.mjs";
import { calendarEventBody } from "./calendar-event.mjs";
import { calendarErrorDiagnostic } from "./calendar-error.mjs";
import { deleteAccount, recentSignIn } from "./account-deletion.mjs";

const required = [
  "APP_ORIGIN",
  "API_ORIGIN",
  "GOOGLE_CLIENT_ID",
];
for (const name of required)
  if (!process.env[name]) throw new Error("Missing " + name);
const origin = new URL(process.env.APP_ORIGIN).origin;
const redirectUri =
  new URL(process.env.API_ORIGIN).origin + "/api/oauth/callback";
const { googleClientSecret, encryptionKey: key } = parseSecrets(process.env.SECRETS);
const scopes = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];
initializeApp();
const db = getFirestore(),
  auth = getAuth(),
  app = express();
const oauth = () =>
  new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    googleClientSecret,
    redirectUri,
  );
const connection = (uid) => db.collection("calendarConnections").doc(uid);
const deletion = (uid) => db.collection("accountDeletions").doc(uid);
const nonce = () => randomBytes(32).toString("base64url");
const safePath = (value) => {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//")
  )
    return "/";
  const url = new URL(value, origin);
  for (const field of [
    "oauth",
    "oauthReason",
    "ticket",
    "oobCode",
    "apiKey",
    "mode",
    "continueUrl",
    "lang",
  ])
    url.searchParams.delete(field);
  return url.origin === origin &&
    ["/", "/log", "/review", "/settings"].includes(url.pathname)
    ? url.pathname + url.search
    : "/";
};
const failure = (res, status, error) => res.status(status).json({ error });
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use("/api", (req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (req.headers.origin === origin) {
    res.set({
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    });
  }
  if (req.method === "OPTIONS")
    return req.headers.origin === origin
      ? res.sendStatus(204)
      : res.sendStatus(403);
  next();
});
app.get("/api/manifest", (req, res) =>
  res
    .type("application/manifest+json")
    .send(
      JSON.stringify(
        shortcutManifest(req.query.entry, req.query.shortcut, origin, req.query.confirm),
      ),
    ),
);
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/oauth/callback", async (req, res) => {
  let target = "/settings", stage = "state_read_failed";
  try {
    if (
      typeof req.query.state !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(req.query.state)
    )
      throw new OAuthFailure("invalid_state");
    const ref = db.collection("oauthStates").doc(req.query.state);
    const pending = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref),
        data = snap.data();
      if (
        !data ||
        data.kind !== "start" ||
        data.expiresAt.toMillis() <= Date.now()
      )
        throw new OAuthFailure("expired_or_used_state");
      tx.delete(ref);
      return data;
    });
    target = safePath(pending.returnTo);
    if (req.query.error) throw new OAuthFailure("consent_denied", req.query.error);
    if (typeof req.query.code !== "string" || !req.query.code)
      throw new OAuthFailure("missing_code");
    stage = "callback_failed";
    const grant = await authorizeCalendar(oauth(), req.query.code, pending, scopes, process.env.GOOGLE_CLIENT_ID);
    stage = "ticket_store_failed";
    const ticketId = nonce();
    const stored = await db.runTransaction(async tx => {
      if ((await tx.get(deletion(pending.uid))).exists) return false;
      tx.create(db.collection("oauthStates").doc(ticketId), {
        kind: "completion",
        uid: pending.uid,
        refreshToken: seal(grant.refreshToken, pending.uid, key),
        googleId: grant.googleId,
        scope: grant.scope,
        expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
      });
      return true;
    });
    if (!stored) {
      await revokeToken(grant.refreshToken);
      throw new OAuthFailure("account_deleting");
    }
    const url = new URL(target, origin);
    url.searchParams.set("oauth", "complete");
    url.searchParams.set("ticket", ticketId);
    res.redirect(303, url.href);
  } catch (error) {
    const diagnostic = oauthDiagnostic(error, "callback", stage);
    console.warn(JSON.stringify(diagnostic));
    const url = new URL(target, origin);
    url.searchParams.set("oauth", "failed");
    url.searchParams.set("oauthReason", diagnostic.reason);
    res.redirect(303, url.href);
  }
});
app.use("/api", async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer "))
      return failure(res, 401, "Sign in again.");
    const decoded = await auth.verifyIdToken(header.slice(7));
    req.user = { uid: decoded.uid, email: decoded.email, authTime: decoded.auth_time };
    if (!(req.method === "DELETE" && req.path === "/account") &&
        (await deletion(decoded.uid).get()).exists)
      return failure(res, 410, "Account deletion is in progress. Return to Settings to retry.");
    next();
  } catch {
    return failure(res, 401, "Sign in again.");
  }
});
app.post("/api/oauth/start", async (req, res) => {
  const state = nonce(),
    verifier = nonce(),
    challenge = createHash("sha256").update(verifier).digest("base64url"),
    n = nonce();
  // A previous grant with broader permissions must be revoked before reconnecting.
  const previous = await connection(req.user.uid).get();
  if (previous.exists && !currentCalendarGrant(previous.data().scope, scopes))
    await revokeConnection(req.user.uid, previous);
  const started = await db.runTransaction(async tx => {
    if ((await tx.get(deletion(req.user.uid))).exists) return false;
    tx.create(db.collection("oauthStates").doc(state), {
      kind: "start",
      uid: req.user.uid,
      returnTo: safePath(req.body?.returnTo),
      verifier,
      nonce: n,
      expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
    });
    return true;
  });
  if (!started) return failure(res, 410, "Account deletion is in progress.");
  const url = oauth().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: false,
    scope: ["openid", ...scopes],
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    login_hint: req.user.email,
    nonce: n,
  });
  res.json({ url });
});
app.post("/api/oauth/complete", async (req, res) => {
  const ticketId = req.body?.ticket;
  if (typeof ticketId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(ticketId))
    return failure(res, 400, "Invalid Calendar connection.");
  try {
    await db.runTransaction(async (tx) => {
      const ref = db.collection("oauthStates").doc(ticketId);
      const pending = (await tx.get(ref)).data();
      if ((await tx.get(deletion(req.user.uid))).exists ||
          !canComplete(pending, req.user.uid) || !currentCalendarGrant(pending.scope, scopes))
        throw new Error("Invalid Calendar connection.");
      tx.set(connection(req.user.uid), {
        refreshToken: pending.refreshToken,
        googleId: pending.googleId,
        scope: pending.scope,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.delete(ref);
    });
    res.json({ ok: true });
  } catch (error) {
    console.warn(JSON.stringify(oauthDiagnostic(error, "completion", "ticket_completion_failed")));
    return failure(res, 400, "Calendar connection could not be completed. Reconnect and try again.");
  }
});
async function revokeToken(token) {
  const result = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
  });
  if (!result.ok && result.status !== 400)
    throw new Error("Calendar revocation failed");
}
async function revokeConnection(uid, snap) {
  if (!snap.exists) return;
  const encrypted = snap.data().refreshToken;
  await revokeToken(open(encrypted, uid, key));
  await db.runTransaction(async tx => {
    const latest = await tx.get(snap.ref);
    if (latest.exists && latest.data().refreshToken === encrypted)
      tx.delete(snap.ref);
  });
}
app.delete("/api/connection", async (req, res) => {
  await revokeConnection(req.user.uid, await connection(req.user.uid).get());
  res.json({ ok: true });
});
app.delete("/api/account", async (req, res) => {
  const uid = req.user.uid;
  if (!recentSignIn(req.user.authTime))
    return failure(res, 403, "For your security, sign out and sign in again before deleting your account.");
  await deleteAccount(uid, {
    block: async () => { await deletion(uid).set({ startedAt: FieldValue.serverTimestamp() }, { merge: true }); },
    revoke: async () => {
      await revokeConnection(uid, await connection(uid).get());
      const pending = await db.collection("oauthStates").where("uid", "==", uid).get();
      for (const item of pending.docs) {
        const data = item.data();
        if (typeof data.refreshToken === "string") await revokeToken(open(data.refreshToken, uid, key));
        await item.ref.delete();
      }
    },
    purge: async () => {
      await db.recursiveDelete(db.collection("users").doc(uid));
    },
    removeAuth: async () => {
      try { await auth.deleteUser(uid); }
      catch (error) { if (error?.code !== "auth/user-not-found") throw error; }
    },
    expireMarker: async () => {
      await deletion(uid).set({ expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000) });
    },
  });
  res.json({ ok: true });
});
async function calendarRequest(req, res, path, options = {}) {
  const data = (await connection(req.user.uid).get()).data();
  if (!data) {
    failure(res, 428, "Connect Google Calendar to continue.");
    return;
  }
  if (!currentCalendarGrant(data.scope, scopes)) {
    failure(res, 428, "Reconnect Google Calendar to use the reduced permissions.");
    return;
  }
  const client = oauth();
  client.setCredentials({
    refresh_token: open(data.refreshToken, req.user.uid, key),
  });
  let token;
  try {
    token = (await client.getAccessToken()).token;
  } catch (error) {
    if (error?.response?.data?.error === "invalid_grant") {
      failure(res, 428, "Calendar access expired. Reconnect Google Calendar.");
      return;
    }
    throw error;
  }
  const result = await fetch("https://www.googleapis.com/calendar/v3/" + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
  });
  if (result.status === 401) {
    failure(res, 428, "Reconnect Google Calendar.");
    return;
  }
  if (!result.ok) {
    if (result.status === 409 && options.method === "POST") return { conflict: true, token };
    const diagnostic = calendarErrorDiagnostic(
      result.status, await result.json().catch(() => null),
      options.method === "POST" ? "insert_event" :
        path.startsWith("users/me/calendarList?") ? "list_calendars" :
          path.includes("/events?") ? "list_events" : "get_event",
    );
    console.warn(JSON.stringify(diagnostic));
    failure(
      res,
      result.status === 403
        ? 403
        : result.status === 429
          ? 429
          : result.status === 400
            ? 400
            : result.status === 404 ? 404 : 502,
      result.status === 403
        ? "Calendar access denied. Choose another calendar or reconnect."
        : result.status === 404
          ? "Calendar or event not found. Choose another calendar or retry."
          : result.status === 400
          ? "Google rejected the Calendar request" +
              (diagnostic.reason === "unknown" ? "." : " (" + diagnostic.reason + ").")
          : "Calendar request failed. Try again.",
    );
    return;
  }
  return result.json();
}
app.get("/api/calendars", async (req, res) => {
  const items = await listCalendars(path => calendarRequest(req, res, path), "writer");
  if (items) res.json(items);
});
app.get("/api/review/calendars", async (req, res) => {
  const items = await listCalendars(path => calendarRequest(req, res, path), "reader");
  if (items) res.json(items);
});
// POST keeps calendar IDs and dates out of infrastructure request URLs.
// This endpoint only performs Google Calendar GET requests.
app.post("/api/review/events", async (req, res) => {
  try {
    const items = await listDailyEvents(path => calendarRequest(req, res, path), req.body);
    if (items) res.json(items);
  } catch (error) {
    if (error instanceof RangeError) return failure(res, 400, error.message);
    throw error;
  }
});
app.post("/api/events", async (req, res) => {
  const { calendarId, event } = req.body ?? {};
  if (
    typeof calendarId !== "string" ||
    !calendarId ||
    calendarId.length > 1024 ||
    !event ||
    !/^[0-9a-v]{5,1024}$/.test(event.id ?? "") ||
    typeof event.summary !== "string" ||
    !event.summary.trim() ||
    event.summary.length > 200 ||
    typeof event.start?.dateTime !== "string" ||
    typeof event.end?.dateTime !== "string"
  )
    return failure(res, 400, "Invalid event.");
  const body = calendarEventBody(event);
  if (!body) return failure(res, 400, "Choose a valid date and duration.");
  const path = "calendars/" + encodeURIComponent(calendarId) + "/events";
  let result = await calendarRequest(req, res, path, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!result) return;
  // On an uncertain delivery, retry the same event ID and retrieve the existing event.
  if (result.conflict) {
    result = await calendarRequest(
      req,
      res,
      path + "/" + encodeURIComponent(event.id),
    );
    if (!result) return;
  }
  res.json({
    id: result.id,
    htmlLink: result.htmlLink,
    summary: result.summary,
  });
});
app.use((error, _req, res, _next) => {
  console.error("Request failed:", error?.name || "Error");
  if (!res.headersSent)
    failure(res, 503, "Service temporarily unavailable. Try again.");
});
app.listen(Number(process.env.PORT || 8080), "0.0.0.0");
