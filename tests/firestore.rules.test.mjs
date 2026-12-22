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
