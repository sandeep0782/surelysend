import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

function getEncryptionKey(): Buffer {
  const key = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error("Invalid credential encryption configuration.");
  }

  return Buffer.from(key, "hex");
}

export function metaSecretContext(
  organization: string,
  metaAppId: string,
  webhookKey: string,
): string {
  return `surelysend:meta-app:${organization}:${metaAppId}:${webhookKey}`;
}

export function encryptMetaAppSecret(
  secret: string,
  context: string,
) {
  const iv = randomBytes(12);

  const cipher = createCipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    iv,
  );

  cipher.setAAD(Buffer.from(context, "utf8"));

  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);

  return {
    appSecretEncrypted: encrypted.toString("hex"),
    appSecretIv: iv.toString("hex"),
    appSecretAuthTag: cipher.getAuthTag().toString("hex"),
  };
}

export function decryptMetaAppSecret(
  credentials: {
    appSecretEncrypted: string;
    appSecretIv: string;
    appSecretAuthTag: string;
  },
  context: string,
): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(credentials.appSecretIv, "hex"),
  );

  decipher.setAAD(Buffer.from(context, "utf8"));

  decipher.setAuthTag(
    Buffer.from(credentials.appSecretAuthTag, "hex"),
  );

  return Buffer.concat([
    decipher.update(
      Buffer.from(credentials.appSecretEncrypted, "hex"),
    ),
    decipher.final(),
  ]).toString("utf8");
}

export function generateWebhookKey(): string {
  return randomBytes(24).toString("hex");
}

export function generateWebhookVerifyToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashWebhookVerifyToken(
  token: string,
): string {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export function verifyWebhookVerifyToken(
  token: string,
  expectedHash: string,
): boolean {
  if (
    typeof token !== "string" ||
    token.length !== 64 ||
    !/^[a-fA-F0-9]{64}$/.test(expectedHash)
  ) {
    return false;
  }

  const actual = Buffer.from(
    hashWebhookVerifyToken(token),
    "hex",
  );

  const expected = Buffer.from(expectedHash, "hex");

  return timingSafeEqual(actual, expected);
}
