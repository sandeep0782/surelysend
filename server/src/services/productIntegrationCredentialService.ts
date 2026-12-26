import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

export interface ProductIntegrationCredentials {
  token?: string;
  apiKey?: string;
  username?: string;
  password?: string;
}

function encryptionKey(): Buffer {
  const value = (
    process.env.PRODUCT_INTEGRATION_ENCRYPTION_KEY || ""
  ).trim();

  if (!/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new Error(
      "Product integration encryption is not configured."
    );
  }

  return Buffer.from(value, "hex");
}

function context(
  organizationId: string,
  integrationId: string
): Buffer {
  if (
    !/^[a-fA-F0-9]{24}$/.test(organizationId) ||
    !/^[a-fA-F0-9]{24}$/.test(integrationId)
  ) {
    throw new Error("Invalid integration credential context.");
  }

  return Buffer.from(
    "surelysend:product-integration:" +
    organizationId.toLowerCase() + ":" +
    integrationId.toLowerCase(),
    "utf8"
  );
}

function validateCredentials(
  value: unknown
): ProductIntegrationCredentials {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error("Invalid integration credentials.");
  }

  const allowed = new Set([
    "token", "apiKey", "username", "password",
  ]);

  const result: Record<string, string> = {};

  for (const [key, item] of Object.entries(value)) {
    if (
      !allowed.has(key) ||
      typeof item !== "string" ||
      item.length > 8192 ||
      /[\r\n\0]/.test(item)
    ) {
      throw new Error("Invalid integration credential field.");
    }

    result[key] = item;
  }

  return result;
}

export function productIntegrationEncryptionAvailable(): boolean {
  try {
    encryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function encryptProductIntegrationCredentials(
  organizationId: string,
  integrationId: string,
  credentials: ProductIntegrationCredentials
): string {
  const validated = validateCredentials(credentials);
  const iv = randomBytes(12);

  const cipher = createCipheriv(
    "aes-256-gcm",
    encryptionKey(),
    iv
  );

  cipher.setAAD(context(organizationId, integrationId));

  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(validated), "utf8"),
    cipher.final(),
  ]);

  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptProductIntegrationCredentials(
  organizationId: string,
  integrationId: string,
  encrypted: string
): ProductIntegrationCredentials {
  if (!encrypted) return {};

  try {
    const parts = encrypted.split(":");

    if (
      parts.length !== 4 ||
      parts[0] !== "v1" ||
      encrypted.length > 100000
    ) {
      throw new Error("Invalid encrypted format.");
    }

    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const ciphertext = Buffer.from(parts[3], "base64url");

    if (iv.length !== 12 || tag.length !== 16) {
      throw new Error("Invalid encrypted credential data.");
    }

    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      iv
    );

    decipher.setAAD(context(organizationId, integrationId));
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    return validateCredentials(JSON.parse(plaintext));
  } catch {
    throw new Error(
      "Unable to decrypt product integration credentials."
    );
  }
}
