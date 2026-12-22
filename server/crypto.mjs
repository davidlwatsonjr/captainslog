import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
export function seal(token, uid, key) {
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(uid));
  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}
export function open(value, uid, key) {
  const all = Buffer.from(value, "base64url"),
    decipher = createDecipheriv("aes-256-gcm", key, all.subarray(0, 12));
  decipher.setAAD(Buffer.from(uid));
  decipher.setAuthTag(all.subarray(12, 28));
  return Buffer.concat([
    decipher.update(all.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
