import test from "node:test";
import assert from "node:assert/strict";
import { shouldArmAuto, autoLogDecision } from "./auto-intent.ts";

const direct = { search: "?entry=Walk&confirm=true", consumed: false, topLevel: true, trustedSource: true, savedAuto: false };
test("only new trusted top-level links arm an automatic write; claimed or completed history entries do not", () => {
  assert.equal(shouldArmAuto(direct), true);
  assert.equal(shouldArmAuto({...direct, consumed: true}), false);
  assert.equal(shouldArmAuto({...direct, topLevel: false}), false);
  assert.equal(shouldArmAuto({...direct, trustedSource: false}), false);
});
test("only successful Calendar reconnection resumes an owned saved automatic intent", () => {
  const returned = {...direct, search:"?oauth=connected", trustedSource:false};
  assert.equal(shouldArmAuto({...returned,savedAuto:true}), true);
  assert.equal(shouldArmAuto(returned), false);
  assert.equal(shouldArmAuto({...returned,search:"?oauth=failed",savedAuto:true}), false);
  assert.equal(shouldArmAuto({...returned,consumed:true,savedAuto:true}), false);
});
const ready = { armed:true, started:false, success:false, busy:false, visible:true, error:false, needsConnect:false, selectedCalendar:true, validShortcut:true, gpsReady:true };
test("automatic submission waits for auth, calendars, visibility and GPS; errors or invalid selections require review", () => {
  assert.equal(autoLogDecision(ready),"submit");
  for (const patch of [{started:true},{success:true},{busy:true},{visible:false},{gpsReady:false},{armed:false},{error:true,needsConnect:true}]) assert.equal(autoLogDecision({...ready,...patch}),"wait");
  assert.equal(autoLogDecision({...ready,error:true}),"review");
  assert.equal(autoLogDecision({...ready,selectedCalendar:false}),"calendar");
  assert.equal(autoLogDecision({...ready,validShortcut:false}),"shortcut");
});
