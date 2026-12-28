import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("public privacy policy explicitly describes protection of sensitive data", () => {
  const html = readFileSync(new URL("../public/privacy/index.html", import.meta.url), "utf8");
  assert.match(html, /<h2 id="data-protection">Protection of sensitive data<\/h2>/);
  const section = html.split('id="data-protection">')[1].split("Your preferences and shortcuts")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const safeguard of [
    /HTTPS \(TLS\).*in transit/i,
    /encrypted at rest/i,
    /AES-256-GCM/,
    /Google Cloud Secret Manager/,
    /verified Firebase authentication/,
    /deny browser access to stored Calendar credentials/,
    /event history stays in Google Calendar/,
  ]) assert.match(section, safeguard);
  assert.doesNotMatch(html, /<script\b/i);
  assert.match(html, /Google API Services User Data Policy/);
  assert.match(html, /mailto:support@davidlwatsonjr\.com/);
});
