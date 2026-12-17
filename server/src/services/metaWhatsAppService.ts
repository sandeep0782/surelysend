import { createDecipheriv } from "node:crypto";
import { get as httpsGet } from "node:https";

const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || "v23.0";

const GRAPH_API_URL = "https://graph.facebook.com";

interface EncryptedCredentials {
  accessTokenEncrypted?: string | null;
  accessTokenIv?: string | null;
  accessTokenAuthTag?: string | null;
}

interface MetaPhoneNumber {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  code_verification_status?: string;
}

interface MetaErrorResponse {
  error?: {
    message?: string;
    code?: number;
    type?: string;
  };
}

export class MetaVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaVerificationError";
  }
}

export function decryptWhatsAppToken(
  credentials: EncryptedCredentials,
): string {
  const { accessTokenEncrypted, accessTokenIv, accessTokenAuthTag } =
    credentials;

  if (!accessTokenEncrypted || !accessTokenIv || !accessTokenAuthTag) {
    throw new MetaVerificationError(
      "No Meta access token is configured for this account.",
    );
  }

  const encryptionKey = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;

  if (!encryptionKey || !/^[a-fA-F0-9]{64}$/.test(encryptionKey)) {
    throw new MetaVerificationError(
      "WhatsApp token encryption key is not configured correctly.",
    );
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(encryptionKey, "hex"),
      Buffer.from(accessTokenIv, "hex"),
    );

    decipher.setAuthTag(Buffer.from(accessTokenAuthTag, "hex"));

    return (
      decipher.update(accessTokenEncrypted, "hex", "utf8") +
      decipher.final("utf8")
    );
  } catch {
    throw new MetaVerificationError(
      "Unable to decrypt the stored Meta access token.",
    );
  }
}

export async function verifyMetaWhatsAppAccount(
  phoneNumberId: string,
  wabaId: string,
  accessToken: string,
): Promise<MetaPhoneNumber> {
  if (!/^\d+$/.test(phoneNumberId) || !/^\d+$/.test(wabaId)) {
    throw new MetaVerificationError("Invalid Meta WABA ID or Phone Number ID.");
  }

  const url = new URL(`${GRAPH_API_URL}/${GRAPH_API_VERSION}/${phoneNumberId}`);

  url.searchParams.set(
    "fields",
    "id,display_phone_number,verified_name,quality_rating,code_verification_status",
  );

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    console.log("[META PHONE VERIFY]", {
      httpStatus: response.status,
      contentType: response.headers.get("content-type"),
    });

    const data = (await response.json()) as MetaPhoneNumber | MetaErrorResponse;

    if (!response.ok) {
      const metaError = "error" in data ? data.error : undefined;
      console.log("[META PHONE ERROR]", {
        code: metaError?.code,
        message: metaError?.message,
      });

      throw new MetaVerificationError(
        metaError?.message || "Meta rejected the WhatsApp credentials.",
      );
    }
    const phone = data as MetaPhoneNumber;

    if (phone.id !== phoneNumberId) {
      throw new MetaVerificationError(
        "Meta returned a different Phone Number ID.",
      );
    }

    // Verify that the phone number belongs to the supplied WABA.
    const wabaUrl = new URL(
      `${GRAPH_API_URL}/${GRAPH_API_VERSION}/${wabaId}/phone_numbers`,
    );

    wabaUrl.searchParams.set("fields", "id");
    wabaUrl.searchParams.set("limit", "100");

    let nextPage: string | undefined = wabaUrl.toString();
    let belongsToWaba = false;
    let pageCount = 0;

    while (nextPage && pageCount < 20) {
      const pageResponse = await fetch(nextPage, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      console.log("[META WABA PHONE CHECK]", {
        httpStatus: pageResponse.status,
        contentType: pageResponse.headers.get("content-type"),
      });

      const pageData = (await pageResponse.json()) as {
        data?: Array<{ id: string }>;
        paging?: { next?: string };
        error?: { message?: string };
      };

      if (!pageResponse.ok) {
        throw new MetaVerificationError(
          pageData.error?.message ||
            "Unable to verify WABA phone number ownership.",
        );
      }

      if (pageData.data?.some((item) => item.id === phoneNumberId)) {
        belongsToWaba = true;
        break;
      }

      const candidate = pageData.paging?.next;

      if (candidate) {
        const parsed = new URL(candidate);

        if (
          parsed.protocol !== "https:" ||
          parsed.hostname !== "graph.facebook.com"
        ) {
          throw new MetaVerificationError("Unexpected Meta pagination URL.");
        }
      }

      nextPage = candidate;
      pageCount += 1;
    }

    if (!belongsToWaba) {
      throw new MetaVerificationError(
        "Phone Number ID could not be confirmed under this WABA.",
      );
    }

    return phone;
  } catch (error) {
    if (error instanceof MetaVerificationError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new MetaVerificationError("Meta API request timed out.");
    }

    throw new MetaVerificationError("Unable to connect to Meta Graph API.");
  } finally {
    clearTimeout(timeout);
  }
}

interface MetaSubscribedApp {
  id?: string;
  name?: string;
  whatsapp_business_api_data?: {
    id?: string;
    name?: string;
  };
}

interface MetaSubscribedAppsResponse {
  data?: MetaSubscribedApp[];
  paging?: {
    next?: string;
  };
  error?: {
    message?: string;
  };
}

export async function verifyMetaWebhookSubscription(
  wabaId: string,
  accessToken: string,
  expectedAppId: string,
): Promise<boolean> {
  if (!/^\d+$/.test(wabaId) || !/^\d+$/.test(expectedAppId)) {
    throw new MetaVerificationError("Invalid Meta WABA ID or App ID.");
  }

  const url = new URL(
    `${GRAPH_API_URL}/${GRAPH_API_VERSION}/${wabaId}/subscribed_apps`,
  );

  url.searchParams.set("limit", "100");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    let nextPage: string | undefined = url.toString();
    let pageCount = 0;

    while (nextPage && pageCount < 20) {
      console.log("[META WEBHOOK CHECK] Starting request", {
        page: pageCount + 1,
        wabaId,
      });
      const response = await new Promise<{
        status: number;
        ok: boolean;
        result: MetaSubscribedAppsResponse;
      }>((resolve, reject) => {
        const request = httpsGet(
          nextPage as string,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: "application/json",
            },
            signal: controller.signal,
          },
          (res) => {
            console.log("[META HTTPS] Response received:", res.statusCode);
            let body = "";
            res.setEncoding("utf8");
            res.on("data", (chunk: string) => {
              body += chunk;
            });
            res.on("error", reject);
            res.on("end", () => {
              try {
                resolve({
                  status: res.statusCode ?? 0,
                  ok: (res.statusCode ?? 0) >= 200 &&
                      (res.statusCode ?? 0) < 300,
                  result: JSON.parse(body) as MetaSubscribedAppsResponse,
                });
              } catch (error) {
                reject(error);
              }
            });
          },
        );
        request.on("error", reject);
      });

      console.log("[META WEBHOOK CHECK] HTTP response", response.status);
      const result = response.result;

      if (!response.ok) {
        const metaError = result.error as
          | {
              message?: string;
              code?: number;
              error_subcode?: number;
              fbtrace_id?: string;
            }
          | undefined;

        throw new MetaVerificationError(
          `Meta webhook verification failed (HTTP ${response.status}, ` +
          `code ${metaError?.code ?? "unknown"}, ` +
          `subcode ${metaError?.error_subcode ?? "unknown"}): ` +
          (metaError?.message || "Unknown Meta error.") +
          (metaError?.fbtrace_id
            ? ` [Trace: ${metaError.fbtrace_id}]`
            : ""),
        );
      }

      if (!Array.isArray(result.data)) {
        throw new MetaVerificationError(
          "Unexpected Meta webhook subscription response.",
        );
      }

      const subscribed = result.data.some(
        (app) =>
          app.id === expectedAppId ||
          app.whatsapp_business_api_data?.id === expectedAppId,
      );

      if (subscribed) {
        return true;
      }

      const candidate = result.paging?.next;

      if (candidate) {
        const parsed = new URL(candidate);

        if (
          parsed.protocol !== "https:" ||
          parsed.hostname !== "graph.facebook.com"
        ) {
          throw new MetaVerificationError("Unexpected Meta pagination URL.");
        }
      }

      nextPage = candidate;
      pageCount += 1;
    }

    if (nextPage) {
      throw new MetaVerificationError(
        "Meta subscription results exceeded the page limit.",
      );
    }

    return false;
  } catch (error) {
    if (error instanceof MetaVerificationError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new MetaVerificationError(
        "Meta webhook subscription request timed out.",
      );
    }

    throw new MetaVerificationError(
      `Unable to check Meta webhook subscription: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  } finally {
    clearTimeout(timeout);
  }
}
