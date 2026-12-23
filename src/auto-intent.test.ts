import test from "node:test";
import assert from "node:assert/strict";
import { armShortcutIntent, shouldArmAuto, autoLogDecision } from "./auto-intent.ts";
import { shortcutLink } from "./domain.ts";

const shortcut = { id:"abc", title:"Walk", order:0, defaultDurationMinutes:15, autoLog:true };
const direct = { search: shortcutLink(shortcut).slice("/log".length), uid:"owner", consumed:false, topLevel:true, navigationType:"PUSH", shortcuts:[shortcut] };
test("arbitrary inbound links, including legacy confirm=true, never arm a write", () => {
  for (const navigationType of ["POP","PUSH","REPLACE"]) {
    assert.equal(shouldArmAuto({...direct, navigationType, search:direct.search+"&confirm=true"}),false);
    assert.equal(shouldArmAuto({...direct, navigationType, token:"forged"}),false);
  }
  assert.equal(shouldArmAuto({...direct, search:"?oauth=connected"}),false);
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
