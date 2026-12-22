import express from "express";
import { randomBytes, createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { OAuth2Client } from "google-auth-library";
import { seal, open } from "./crypto.mjs";
import { shortcutManifest } from "./manifest.mjs";
import { validIdentity, canComplete } from "./oauth-flow.mjs";

const required = [
  "APP_ORIGIN",
  "API_ORIGIN",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "TOKEN_ENCRYPTION_KEY",
];
for (const name of required)
  if (!process.env[name]) throw new Error("Missing " + name);
const origin = new URL(process.env.APP_ORIGIN).origin;
const redirectUri =
  new URL(process.env.API_ORIGIN).origin + "/api/oauth/callback";
const key = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY, "base64");
if (key.length !== 32)
  throw new Error("TOKEN_ENCRYPTION_KEY must contain 32 bytes");
const scopes = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];
initializeApp();
const db = getFirestore(),
  auth = getAuth(),
  app = express();
const oauth = () =>
  new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri,
  );
const connection = (uid) => db.collection("calendarConnections").doc(uid);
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
    "ticket",
    "oobCode",
    "apiKey",
    "mode",
    "continueUrl",
    "lang",
  ])
    url.searchParams.delete(field);
  return url.origin === origin &&
    ["/", "/log", "/settings"].includes(url.pathname)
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
        shortcutManifest(req.query.entry, req.query.shortcut, origin),
      ),
    ),
);
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/oauth/callback", async (req, res) => {
  let target = "/settings";
  try {
    if (
      typeof req.query.state !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(req.query.state)
    )
      throw new Error();
    const ref = db.collection("oauthStates").doc(req.query.state);
    const pending = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref),
        data = snap.data();
      if (
        !data ||
        data.kind !== "start" ||
        data.expiresAt.toMillis() <= Date.now()
      )
        throw new Error();
      tx.delete(ref);
      return data;
    });
    target = safePath(pending.returnTo);
    if (typeof req.query.code !== "string" || req.query.error)
      throw new Error();
    const client = oauth();
    const { tokens } = await client.getToken({
      code: req.query.code,
      codeVerifier: pending.verifier,
    });
    if (!tokens.id_token || !tokens.refresh_token) throw new Error();
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const identity = ticket.getPayload();
    if (!validIdentity(identity, pending, tokens.scope || "", scopes))
      throw new Error();
    const ticketId = nonce();
    await db
      .collection("oauthStates")
      .doc(ticketId)
      .create({
        kind: "completion",
        uid: pending.uid,
        refreshToken: seal(tokens.refresh_token, pending.uid, key),
        googleId: identity.sub,
        expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
      });
    const url = new URL(target, origin);
    url.searchParams.set("oauth", "complete");
    url.searchParams.set("ticket", ticketId);
    res.redirect(303, url.href);
  } catch {
    const url = new URL(target, origin);
    url.searchParams.set("oauth", "failed");
    res.redirect(303, url.href);
  }
});
app.use("/api", async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer "))
      return failure(res, 401, "Sign in again.");
    const decoded = await auth.verifyIdToken(header.slice(7));
    req.user = { uid: decoded.uid, email: decoded.email };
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
  await db
    .collection("oauthStates")
    .doc(state)
    .create({
      kind: "start",
      uid: req.user.uid,
      returnTo: safePath(req.body?.returnTo),
      verifier,
      nonce: n,
      expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
    });
  const url = oauth().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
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
      if (!canComplete(pending, req.user.uid))
        throw new Error("Invalid Calendar connection.");
      tx.set(connection(req.user.uid), {
        refreshToken: pending.refreshToken,
        googleId: pending.googleId,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.delete(ref);
    });
    res.json({ ok: true });
  } catch {
    return failure(
      res,
      400,
      "Calendar connection could not be completed. Reconnect and try again.",
    );
  }
});
app.delete("/api/connection", async (req, res) => {
  const ref = connection(req.user.uid),
    data = (await ref.get()).data();
  if (data) {
    const token = open(data.refreshToken, req.user.uid, key);
    const result = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
    if (!result.ok && result.status !== 400)
      return failure(res, 503, "Could not disconnect. Try again.");
    await ref.delete();
  }
  res.json({ ok: true });
});
async function calendarRequest(req, res, path, options = {}) {
  const data = (await connection(req.user.uid).get()).data();
  if (!data) {
    failure(res, 428, "Connect Google Calendar to continue.");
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
    if (result.status === 409) return { conflict: true, token };
    failure(
      res,
      result.status === 403
        ? 403
        : result.status === 429
          ? 429
          : result.status === 400
            ? 400
            : 502,
      result.status === 403
        ? "Calendar access denied. Choose a writable calendar or reconnect."
        : result.status === 400
          ? "Google rejected the event. Check its date and duration."
          : "Calendar request failed. Try again.",
    );
    return;
  }
  return result.json();
}
app.get("/api/calendars", async (req, res) => {
  const items = [];
  let pageToken;
  do {
    const query = new URLSearchParams({
      minAccessRole: "writer",
      maxResults: "250",
    });
    if (pageToken) query.set("pageToken", pageToken);
    const page = await calendarRequest(
      req,
      res,
      "users/me/calendarList?" + query,
    );
    if (!page) return;
    for (const item of page.items ?? [])
      items.push({
        id: item.primary ? "primary" : item.id,
        name: item.summaryOverride || item.summary || "Untitled calendar",
      });
    pageToken = page.nextPageToken;
  } while (pageToken);
  res.json(items);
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
  const body = {
    id: event.id,
    summary: event.summary,
    description:
      typeof event.description === "string" ? event.description : undefined,
    location: typeof event.location === "string" ? event.location : undefined,
    start: { dateTime: event.start.dateTime },
    end: { dateTime: event.end.dateTime },
    endTimeUnspecified: event.endTimeUnspecified === true,
  };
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
