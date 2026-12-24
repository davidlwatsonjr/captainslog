// Browser errors are intentionally broad; avoid assuming permission or hardware state.
export function nfcErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  switch (name) {
    case "NotAllowedError":
      return "NFC access was denied or the tag already contains data. Allow NFC in site permissions and use a blank sticker.";
    case "NotReadableError":
      return "NFC is unavailable to the browser. Turn on NFC in Android settings, then retry.";
    case "NotSupportedError":
      return "This browser could not connect to an NFC writer. Check that NFC is enabled and supported, or copy the link to an NFC writer app.";
    case "NetworkError":
      return "The transfer failed. Keep a compatible blank sticker against your phone until writing finishes.";
    default:
      return "The sticker was not written. Check NFC settings, permissions and tag capacity, or copy the link to an NFC writer app.";
  }
}
