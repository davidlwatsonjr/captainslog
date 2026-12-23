import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./style.css", import.meta.url), "utf8");
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + .05) / (dark + .05);
}
test("light and dark visual themes retain readable text and discernible control boundaries", () => {
  const themes = [...css.matchAll(/:root\s*\{([^}]+)\}/g)].map(match =>
    Object.fromEntries([...match[1].matchAll(/--([\w-]+):\s*(#[\da-f]{6})\b/gi)].map(([, key, color]) => [key, color])),
  );
  assert.equal(themes.length, 2);
  for (const theme of themes) {
    const pairs = [
      ["text", "canvas"], ["text", "surface"], ["text", "field"], ["text", "hover"],
      ["muted", "canvas"], ["muted", "surface"], ["muted", "field"], ["muted", "hover"],
      ["accent-text", "surface"], ["accent-text", "canvas"], ["accent-text", "accent-soft"], ["accent-text", "hover"],
      ["danger", "surface"], ["danger", "danger-soft"], ["warning", "warning-soft"], ["warning", "accent-soft"], ["success", "success-soft"],
    ];
    for (const [fg, bg] of pairs) assert.ok(contrast(theme[fg], theme[bg]) >= 4.5, fg + " on " + bg);
    for (const color of [theme.accent, theme["accent-hover"]]) assert.ok(contrast("#ffffff", color) >= 4.5);
    for (const surface of ["field", "surface", "hover"]) assert.ok(contrast(theme["control-border"], theme[surface]) >= 3, "control boundary on " + surface);
    for (const surface of ["canvas", "field", "surface"]) assert.ok(contrast(theme.focus, theme[surface]) >= 3, "focus indicator on " + surface);
  }
});
