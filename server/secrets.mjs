import { parseEnv } from "node:util";

// The runtime injects a single Secret Manager payload; never log its contents.
export function parseSecrets(payload) {
  if (typeof payload !== "string" || !payload.trim())
    throw new Error("Missing required SECRETS bundle");
  let parsed;
  try {
    parsed = parseEnv(payload);
  } catch {
    throw new Error("Invalid SECRETS .env format");
  }
  const googleClientSecret = parsed["calendar-oauth-client-secret"];
  const encodedKey = parsed["calendar-token-encryption-key"];
  if (!googleClientSecret?.trim() || !encodedKey?.trim())
    throw new Error("Missing required Calendar credentials in SECRETS");
  const encryptionKey = Buffer.from(encodedKey, "base64");
  if (encryptionKey.length !== 32 || encryptionKey.toString("base64") !== encodedKey)
    throw new Error("calendar-token-encryption-key must be base64 for exactly 32 bytes");
  return { googleClientSecret, encryptionKey };
}
