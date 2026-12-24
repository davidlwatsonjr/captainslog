import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("main manifest exposes four ordered actions with valid PNG icons", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  assert.deepEqual(manifest.shortcuts.map((s: {name:string;url:string}) => [s.name,s.url]), [
    ["Log event","/log"], ["Shortcuts","/"], ["Daily Review","/review"], ["Settings","/settings"]
  ]);
  for (const shortcut of manifest.shortcuts) {
    const icon = shortcut.icons[0];
    assert.equal(icon.sizes, "192x192");
    const png = readFileSync("public" + icon.src);
    assert.equal(png.subarray(1,4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), 192);
    assert.equal(png.readUInt32BE(20), 192);
  }
  assert.equal(new Set(manifest.shortcuts.map((s: {icons:{src:string}[]}) => s.icons[0].src)).size, 4);
  assert.equal(manifest.id, "/");
  assert.equal(manifest.share_target.action, "/share/");
});
