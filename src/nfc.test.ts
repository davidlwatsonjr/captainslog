import test from "node:test";
import assert from "node:assert/strict";
import { nfcErrorMessage } from "./nfc.ts";
test("NFC errors distinguish permission, hardware and transfer failures", () => {
  assert.match(nfcErrorMessage(new DOMException("", "NotAllowedError")), /denied.*already contains/);
  assert.match(nfcErrorMessage(new DOMException("", "NotReadableError")), /Android settings/);
  assert.match(nfcErrorMessage(new DOMException("", "NotSupportedError")), /could not connect/);
  assert.match(nfcErrorMessage(new DOMException("", "NetworkError")), /transfer failed/);
  assert.match(nfcErrorMessage(null), /not written/);
});
