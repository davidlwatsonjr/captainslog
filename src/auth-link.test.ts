import test from "node:test";
import assert from "node:assert/strict";
import { cleanAuthPath } from "./auth-link.ts";
test("email-link return preserves shortcut while removing auth codes and tickets", () => {
  assert.equal(
    cleanAuthPath(
      "https://example.com/log?entry=Walk+Dogs&shortcut=abc&oobCode=code&mode=signIn&ticket=secret&oauthReason=missing_calendar_permissions",
    ),
    "/log?entry=Walk+Dogs&shortcut=abc",
  );
});
test("email-link return preserves all logging parameters including explicit confirmation", () => {
  assert.equal(cleanAuthPath("https://example.com/log?entry=Walk&duration=15&offset=-120&location=Home&notes=Hi&calendar=primary&confirm=true&mode=signIn&oobCode=code"),
    "/log?entry=Walk&duration=15&offset=-120&location=Home&notes=Hi&calendar=primary&confirm=true");
});
test("email-link return preserves the daily review date", () => {
  assert.equal(cleanAuthPath("https://example.com/review?day=2026-12-22&mode=signIn&oobCode=code"), "/review?day=2026-12-22");
});
