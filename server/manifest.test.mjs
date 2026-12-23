import { test } from "node:test";
import assert from "node:assert/strict";
import { shortcutManifest } from "./manifest.mjs";
test("installing a shortcut preserves its local deep link and has a distinct stable identity", () => {
  const m = shortcutManifest("Walk Dogs & Cats", "abc");
  const start = new URL(m.start_url, "https://example.com");
  assert.equal(start.pathname, "/log");
  assert.equal(start.searchParams.get("entry"), "Walk Dogs & Cats");
  assert.equal(start.searchParams.get("shortcut"), "abc");
  assert.equal(m.id, shortcutManifest("Renamed", "abc").id);
  assert.notEqual(m.id, "/");
  assert.equal(m.icons.length, 3);
});

test("cross-origin manifest resolves install URL, scope and artwork to the frontend", () => {
  const origin = "https://captainslog.example";
  const m = shortcutManifest("Walk Dogs", "abc", origin);
  assert.equal(new URL(m.start_url).origin, origin);
  assert.equal(m.scope, origin + "/");
  assert.ok(m.icons.every((i) => new URL(i.src).origin === origin));
  assert.equal(new URL(m.id).origin, origin);
});
test("confirmed installed shortcuts preserve automatic launch and stable distinct identity", () => {
  const manual = shortcutManifest("Walk", "abc", "https://example.com");
  const automatic = shortcutManifest("Walk", "abc", "https://example.com", "true");
  assert.equal(new URL(automatic.start_url).searchParams.get("confirm"), "true");
  assert.ok(automatic.name.includes("Auto-log"));
  assert.notEqual(automatic.id, manual.id);
  assert.equal(new URL(shortcutManifest("", "", "https://example.com", "true").start_url).searchParams.has("confirm"), false);
});
