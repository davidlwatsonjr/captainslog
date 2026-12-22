import { before, after, test } from "node:test";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-captainslog",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
after(async () => env?.cleanup());
test("settings and shortcuts are writeable only by owner; credentials never accessible", async () => {
  const owner = env.authenticatedContext("alice").firestore(),
    other = env.authenticatedContext("bob").firestore(),
    guest = env.unauthenticatedContext().firestore();
  const settings = {
    defaultCalendarId: null,
    autoCaptureLocation: true,
    updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(owner, "users/alice"), settings));
  await assertSucceeds(getDoc(doc(owner, "users/alice")));
  await assertFails(getDoc(doc(other, "users/alice")));
  await assertFails(setDoc(doc(other, "users/alice"), settings));
  await assertFails(getDoc(doc(guest, "users/alice")));
  const shortcut = {
    title: "Walk Dogs",
    order: 0,
    defaultDurationMinutes: 0,
    calendarId: null,
    createdAt: serverTimestamp(),
  };
  await assertSucceeds(
    setDoc(doc(owner, "users/alice/shortcuts/walk"), shortcut),
  );
  await assertSucceeds(setDoc(doc(owner, "users/alice/shortcuts/auto"), { ...shortcut, autoLog: true }));
  await assertFails(setDoc(doc(owner, "users/alice/shortcuts/bad-auto"), { ...shortcut, autoLog: "true" }));
  await assertFails(setDoc(doc(other, "users/alice/shortcuts/auto"), { ...shortcut, autoLog: false }));

  for (const offset of [-10080, -120, 0, 30, 10080]) {
    await assertSucceeds(setDoc(doc(owner, "users/alice/shortcuts/offset-" + offset), { ...shortcut, defaultOffsetMinutes: offset }));
  }
  for (const [i, offset] of [-10081, 10081, 1.5, "30", null].entries()) {
    await assertFails(setDoc(doc(owner, "users/alice/shortcuts/bad-offset-" + i), { ...shortcut, defaultOffsetMinutes: offset }));
  }
  await assertFails(setDoc(doc(other, "users/alice/shortcuts/other-offset"), { ...shortcut, defaultOffsetMinutes: 30 }));
  await assertFails(getDoc(doc(other, "users/alice/shortcuts/walk")));
  await assertFails(
    setDoc(doc(owner, "users/alice/shortcuts/bad"), {
      ...shortcut,
      defaultDurationMinutes: -1,
    }),
  );
  await assertFails(
    setDoc(doc(owner, "users/alice"), { ...settings, refreshToken: "never" }),
  );
  await assertFails(
    setDoc(doc(owner, "calendarConnections/alice"), { refreshToken: "never" }),
  );
  await assertFails(getDoc(doc(owner, "calendarConnections/alice")));
  await assertFails(getDoc(doc(owner, "oauthStates/state")));
});

test("an account deletion marker blocks old session writes and cannot be modified by clients", async () => {
  const owner = env.authenticatedContext("deleting").firestore();
  const settings = { defaultCalendarId: null, autoCaptureLocation: true, updatedAt: serverTimestamp() };
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "accountDeletions/deleting"), { startedAt: serverTimestamp() });
  });
  await assertFails(setDoc(doc(owner, "users/deleting"), settings));
  await assertFails(setDoc(doc(owner, "users/deleting/shortcuts/walk"), {
    title: "Walk", order: 0, createdAt: serverTimestamp(),
  }));
  await assertFails(getDoc(doc(owner, "accountDeletions/deleting")));
  await assertFails(setDoc(doc(owner, "accountDeletions/deleting"), {}));
});
