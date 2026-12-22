import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
} from "firebase/auth";
import { cleanAuthPath } from "./auth-link";
const env = import.meta.env;
export const apiBase = (env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const configured = Boolean(
  env.VITE_FIREBASE_API_KEY &&
  env.VITE_FIREBASE_PROJECT_ID &&
  env.VITE_FIREBASE_AUTH_DOMAIN &&
  env.VITE_FIREBASE_APP_ID,
);
export const app = configured
  ? initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    })
  : null;
export const auth = app ? getAuth(app) : null;
export async function login() {
  if (!auth) throw new Error("Firebase setup is required.");
  await signInWithPopup(auth, new GoogleAuthProvider());
}
const emailKey = "captainslog:signin-email";
export function isEmailLink() {
  return Boolean(auth && isSignInWithEmailLink(auth, window.location.href));
}
export function savedEmail() {
  try {
    return localStorage.getItem(emailKey) || "";
  } catch {
    return "";
  }
}
export async function sendEmailLink(email: string) {
  if (!auth) throw new Error("Firebase setup is required.");
  await sendSignInLinkToEmail(auth, email, {
    url: window.location.origin + cleanAuthPath(window.location.href),
    handleCodeInApp: true,
  });
  try {
    localStorage.setItem(emailKey, email);
  } catch {
    /* email can be entered on return */
  }
}
export async function finishEmailLink(email: string) {
  if (!auth) throw new Error("Firebase setup is required.");
  await signInWithEmailLink(auth, email, window.location.href);
  try {
    localStorage.removeItem(emailKey);
  } catch {}
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const user = auth?.currentUser;
  if (!user) throw new ApiError(401, "Sign in again.");
  const response = await fetch(apiBase + "/api/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + (await user.getIdToken()),
      "Content-Type": "application/json",
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || json === null)
    throw new ApiError(
      response.ok ? 502 : response.status,
      json?.error || "Could not reach Captain’s Log. Try again.",
    );
  return json as T;
}
export async function connect(returnTo: string) {
  const { url } = await api<{ url: string }>("oauth/start", "POST", {
    returnTo,
  });
  window.location.assign(url);
}
