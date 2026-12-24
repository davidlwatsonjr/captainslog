import test from "node:test";
import assert from "node:assert/strict";
import { validRelease, sameRelease, shortBuild } from "./release-domain.ts";
test("release identity compares builds even when the version is unchanged", () => {
  const running = { version: "0.1.1", build: "a".repeat(40) };
  const published = { version: running.version, build: "b".repeat(40) };
  assert.equal(validRelease(running), true);
  assert.equal(sameRelease(running, published), false);
  assert.equal(sameRelease(running, { ...running }), true);
  assert.equal(shortBuild(running.build), "aaaaaaa");
  assert.equal(validRelease({ version: "0.1.1", build: "local-" + "c".repeat(16) }), true);
  assert.equal(validRelease({ version: "0.1.1", build: "bad" }), false);
  assert.equal(validRelease({ version: "latest", build: running.build }), false);
  assert.equal(validRelease(null), false);
});
