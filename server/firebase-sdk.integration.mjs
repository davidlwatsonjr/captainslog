import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";
const projectId = "demo-captainslog";
assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^(127\.0\.0\.1|localhost):\d+$/);
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "", /^(127\.0\.0\.1|localhost):\d+$/);
const app = initializeApp({projectId}, "pr14-integration");
const auth = getAuth(app), db = getFirestore(app), uid = randomUUID();
const user = await auth.createUser({uid, email: uid+"@example.test", password:"test-only-1234"});
try {
  const base = "http://" + process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const res = await fetch(base + "/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:user.email,password:"test-only-1234",returnSecureToken:true})});
  assert.equal(res.status, 200);
  const {idToken} = await res.json();
  assert.equal((await auth.verifyIdToken(idToken)).uid, uid);
  await assert.rejects(auth.verifyIdToken("not-a-token"));
  const ref = db.doc("accountDeletions/"+uid);
  const preset = db.doc("users/"+uid+"/shortcuts/demo");
  await db.runTransaction(async tx => { assert.equal((await tx.get(ref)).exists,false); tx.set(ref,{startedAt:FieldValue.serverTimestamp()}); tx.set(preset,{title:"test"}); });
  assert.ok((await ref.get()).data().startedAt instanceof Timestamp);
  assert.equal((await preset.get()).data().title,"test");
  await db.recursiveDelete(db.doc("users/"+uid));
  assert.equal((await preset.get()).exists,false);
  await ref.delete();
  console.log("PASS: Auth token verification + Firestore transaction, timestamp, read and recursive delete against local emulators");
} finally { await auth.deleteUser(uid); await db.terminate(); await deleteApp(app); }
