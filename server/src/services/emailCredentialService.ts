
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

export function emailEncryptionConfigured() {
  return /^[a-f0-9]{64}$/i.test(
    process.env.EMAIL_CREDENTIALS_ENCRYPTION_KEY || ""
  );
}

function getKey() {
  if (!emailEncryptionConfigured()) {
    throw new Error("Email credential encryption is not configured.");
  }

  return Buffer.from(
    process.env.EMAIL_CREDENTIALS_ENCRYPTION_KEY!,
    "hex"
  );
}

export function encryptEmailCredential(
  value: string,
  organizationId: string
) {
  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);

  cipher.setAAD(Buffer.from(
    "surelysend:email:" + organizationId.toLowerCase()
  ));

  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

export function decryptEmailCredential(
  value: string,
  organizationId: string
) {
  const [version, iv, tag, encrypted, ...rest] = value.split(":");

  if (
    version !== "v1" ||
    !iv || !tag || !encrypted || rest.length
  ) {
    throw new Error("Invalid encrypted email credential.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(iv, "base64url")
  );

  decipher.setAAD(Buffer.from(
    "surelysend:email:" + organizationId.toLowerCase()
  ));

  decipher.setAuthTag(Buffer.from(tag, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
