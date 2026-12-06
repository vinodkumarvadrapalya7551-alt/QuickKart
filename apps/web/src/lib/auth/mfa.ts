import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";

function encryptionKey(): Buffer {
  const configured = process.env.MFA_ENCRYPTION_KEY;
  if (!configured) throw new Error("MFA_ENCRYPTION_KEY is required for admin MFA");
  const fromBase64 = Buffer.from(configured, "base64");
  if (fromBase64.length === 32) return fromBase64;
  const fromHex = Buffer.from(configured, "hex");
  if (fromHex.length === 32 && /^[0-9a-f]{64}$/i.test(configured)) return fromHex;
  if (configured.length < 32) throw new Error("MFA_ENCRYPTION_KEY must be at least 32 characters");
  return createHash("sha256").update(configured).digest();
}

export function encryptMfaSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptMfaSecret(value: string): string {
  const [ivPart, tagPart, ciphertextPart] = value.split(".");
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error("Invalid encrypted MFA secret");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
