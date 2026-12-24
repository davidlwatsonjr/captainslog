import test from "node:test";
import assert from "node:assert/strict";
import { notesForAppend, sharedDraft } from "./capture.ts";
import { NOTES_LIMIT, requestsAutoLog } from "./domain.ts";

test("append a paragraph only when there is room to type", () => {
  assert.equal(notesForAppend(""), "");
  assert.equal(notesForAppend("Morning"), "Morning\n\n");
  const full = "x".repeat(NOTES_LIMIT - 2);
  assert.equal(notesForAppend(full), full);
});
test("shared fields are plain text, never shortcut instructions", () => {
  const link = "https://example.org/?entry=test&confirm=true";
  const share = sharedDraft(new URLSearchParams({title:"Article", text:link, url:link, confirm:"true"}));
  assert.deepEqual(share, { title:"Article", notes:link });
  assert.equal(requestsAutoLog(new URLSearchParams(share).toString()), false);
  assert.deepEqual(sharedDraft(new URLSearchParams({ text:"Notes only" })), {title:"", notes:"Notes only"});
  const long = "a".repeat(210);
  assert.deepEqual(sharedDraft(new URLSearchParams({title:long})), {title:long.slice(0,200),notes:long});
});
