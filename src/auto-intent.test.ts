import test from "node:test";
import assert from "node:assert/strict";
import { armShortcutIntent, shouldArmAuto, autoLogDecision } from "./auto-intent.ts";
import { shortcutLink } from "./domain.ts";

const shortcut = { id:"abc", title:"Walk", order:0, defaultDurationMinutes:15, autoLog:true };
const direct = { search: shortcutLink(shortcut).slice("/log".length), uid:"owner", consumed:false, topLevel:true, navigationType:"PUSH", shortcuts:[shortcut], trustedSource:true };
test("fresh top-level explicitly confirmed bookmark, CLI and installed launches arm, but detected external links require review", () => {
  assert.equal(shouldArmAuto({...direct,navigationType:"POP"}),true);
  assert.equal(shouldArmAuto({...direct,search:"?entry=Walk&confirm=true"}),true);
  assert.equal(shouldArmAuto({...direct,trustedSource:false}),false);
  assert.equal(shouldArmAuto({...direct,topLevel:false}),false);
  assert.equal(shouldArmAuto({...direct,consumed:true}),false);
  assert.equal(shouldArmAuto({...direct,search:"?entry=Walk&confirm=true&oauth=connected"}),false);
  for (const search of ["?entry=Walk","?entry=Walk&confirm=false","?entry=Walk&confirm=True","?entry=Walk&confirm=true&confirm=true","?entry=&confirm=true","?entry=Walk&entry=Other&confirm=true"])
    assert.equal(shouldArmAuto({...direct,search}),false);
  assert.equal(shouldArmAuto({...direct,token:"forged"}),false);
});
test("deliberate opted-in shortcut arms exactly one matching in-app navigation", () => {
  const token = armShortcutIntent("owner",shortcut);
  assert.equal(shouldArmAuto({...direct, token}),true);
  assert.equal(shouldArmAuto({...direct, token}),false);
  assert.equal(armShortcutIntent("owner",{...shortcut,autoLog:false}),undefined);
});
test("intent rejects wrong account, altered/custom URLs, history, ousted shortcut, embedded contexts and OAuth return", () => {
  for (const patch of [
    {uid:"other"}, {search:direct.search+"&notes=changed"}, {navigationType:"POP"},
    {navigationType:"REPLACE"}, {consumed:true}, {topLevel:false}, {shortcuts:[]},
    {shortcuts:[{...shortcut,autoLog:false}]}, {search:"?oauth=connected"}, {token:"forged"}
  ]) {
    const token = armShortcutIntent("owner",shortcut);
    assert.equal(shouldArmAuto({...direct, token, ...patch}),false);
    assert.equal(shouldArmAuto({...direct, token}),false);
  }
});
const ready = { armed:true, started:false, success:false, busy:false, visible:true, error:false, needsConnect:false, selectedCalendar:true, validShortcut:true, gpsReady:true };
test("automatic submission waits for auth, calendars, visibility and GPS; errors or invalid selections require review", () => {
  assert.equal(autoLogDecision(ready),"submit");
  for (const patch of [{started:true},{success:true},{busy:true},{visible:false},{gpsReady:false},{armed:false},{error:true,needsConnect:true}]) assert.equal(autoLogDecision({...ready,...patch}),"wait");
  assert.equal(autoLogDecision({...ready,error:true}),"review");
  assert.equal(autoLogDecision({...ready,selectedCalendar:false}),"calendar");
  assert.equal(autoLogDecision({...ready,validShortcut:false}),"shortcut");
});
