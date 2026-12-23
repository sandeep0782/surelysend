import { decryptWhatsAppToken } from "./metaWhatsAppService";
import WhatsAppAccount from "../models/WhatsAppAccount";
import { assertMetaAppEligible } from "./metaAppEligibilityService";

const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || "v23.0";

interface SendTemplateParams {
  accountId: string;
  organizationId: string;
  recipient: string;
  templateName: string;
  languageCode?: string;
  templateVariables?: string[];
  headerImageUrl?: string;
  headerTextVariables?: string[];
}

interface MetaSendResponse {
  messages?: Array<{ id: string }>;
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
    error_data?: Record<string, unknown>;
    fbtrace_id?: string;
  };
}

export class WhatsAppSendError extends Error {
  constructor(
    message: string,
    public readonly outcome: "rejected" | "uncertain",
    public readonly httpStatus?: number,
    public readonly metaErrorCode?: number,
    public readonly metaErrorSubcode?: number,
    public readonly metaFbtraceId?: string,
    public readonly metaErrorData?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "WhatsAppSendError";
  }
}

export async function sendWhatsAppTemplate({
  accountId,
  organizationId,
  recipient,
  templateName,
  languageCode = "en_US",
  templateVariables = [],
  headerTextVariables = [],
  headerImageUrl = "",
}: SendTemplateParams): Promise<string> {
  // Validate configuration before contacting Meta.
  const account = await WhatsAppAccount.findOne({
    _id: accountId,
    organization: organizationId,
    status: "connected",
    isActive: true,
  }).select("+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag");

  if (!account) {
    throw new WhatsAppSendError(
      "Connected WhatsApp account not found.",
      "rejected",
    );
  }

  try {
    await assertMetaAppEligible(account);
  } catch {
    throw new WhatsAppSendError(
      "Meta App or organization is inactive or unavailable.",
      "rejected",
    );
  }

  const accessToken = decryptWhatsAppToken({
    accessTokenEncrypted: account.accessTokenEncrypted,
    accessTokenIv: account.accessTokenIv,
    accessTokenAuthTag: account.accessTokenAuthTag,
  });

  const phoneNumberId = account.phoneNumberId;

  if (!/^\d+$/.test(phoneNumberId)) {
    throw new WhatsAppSendError(
      "Invalid WhatsApp Phone Number ID.",
      "rejected",
    );
  }

  if (!/^[1-9]\d{7,14}$/.test(recipient)) {
    throw new WhatsAppSendError("Invalid recipient phone number.", "rejected");
  }

  if (!/^[a-z0-9_]+$/.test(templateName)) {
    throw new WhatsAppSendError("Invalid WhatsApp template name.", "rejected");
  }

  if (headerImageUrl) {
    try {
      const imageUrl = new URL(headerImageUrl);
      if (imageUrl.protocol !== "https:") {
        throw new Error("HTTPS required");
      }
    } catch {
      throw new WhatsAppSendError(
        "Invalid header image URL. Use a valid HTTPS image link.",
        "rejected",
      );
    }
  }

  const templateComponents: Array<Record<string, unknown>> = [];

  if (headerImageUrl && headerTextVariables.length > 0) {
    throw new WhatsAppSendError(
      "Cannot send both IMAGE and TEXT header parameters.",
      "rejected",
    );
  }

  if (headerImageUrl) {
    templateComponents.push({
      type: "header",
      parameters: [
        {
          type: "image",
          image: { link: headerImageUrl },
        },
      ],
    });
  } else if (headerTextVariables.length > 0) {
    templateComponents.push({
      type: "header",
      parameters: headerTextVariables.map((value) => ({
        type: "text",
        text: value,
      })),
    });
  }

  if (templateVariables.length > 0) {
    templateComponents.push({
      type: "body",
      parameters: templateVariables.map((value) => ({
        type: "text",
        text: value,
      })),
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    let response: globalThis.Response;

    try {
      response = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: recipient,
            type: "template",
            template: {
              name: templateName,
              language: {
                code: languageCode,
              },
              ...(templateComponents.length > 0
                ? { components: templateComponents }
                : {}),
            },
          }),
          signal: controller.signal,
          redirect: "error",
        },
      );
    } catch (error) {
      throw new WhatsAppSendError(
        "Meta network request failed.",
        "uncertain",
      );
    }

    let data: MetaSendResponse;

    try {
      data = (await response.json()) as MetaSendResponse;
    } catch {
      throw new WhatsAppSendError(
        "Unable to parse Meta response.",
        "uncertain",
        response.status,
      );
    }

    if (!response.ok) {
      throw new WhatsAppSendError(
        "Meta rejected the WhatsApp message.",
        "rejected",
        response.status,
        data.error?.code,
        data.error?.error_subcode,
        data.error?.fbtrace_id,
      );
    }

    const messageId = data.messages?.[0]?.id;

    if (!messageId) {
      throw new WhatsAppSendError(
        "Meta accepted the request but returned no message ID.",
        "uncertain",
        response.status,
      );
    }

    return messageId;
  } finally {
    clearTimeout(timeout);
  }
}


// Send free-form text within the customer-service window.
// The caller is responsible for checking the inbound message timestamp.
export async function sendWhatsAppText({
  accountId,
  organizationId,
  recipient,
  text,
}: {
  accountId: string;
  organizationId: string;
  recipient: string;
  text: string;
}): Promise<string> {
  if (!/^[1-9]\d{7,14}$/.test(recipient)) {
    throw new WhatsAppSendError("Invalid recipient.", "rejected");
  }

  if (!text.trim() || text.length > 4096) {
    throw new WhatsAppSendError(
      "Message must contain 1 to 4096 characters.",
      "rejected",
    );
  }

  const account = await WhatsAppAccount.findOne({
    _id: accountId,
    organization: organizationId,
    status: "connected",
    isActive: true,
  }).select("+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag");

  if (!account) {
    throw new WhatsAppSendError(
      "Connected WhatsApp account not found.",
      "rejected",
    );
  }

  if (!/^\d+$/.test(account.phoneNumberId)) {
    throw new WhatsAppSendError(
      "Invalid WhatsApp Phone Number ID.",
      "rejected",
    );
  }

  try {
    await assertMetaAppEligible(account);
  } catch {
    throw new WhatsAppSendError(
      "Meta App or organization is inactive or unavailable.",
      "rejected",
    );
  }

  const token = decryptWhatsAppToken({
    accessTokenEncrypted: account.accessTokenEncrypted,
    accessTokenIv: account.accessTokenIv,
    accessTokenAuthTag: account.accessTokenAuthTag,
  });

  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 15000);

  try {
    let response: globalThis.Response;

    try {
      response = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${account.phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: recipient,
            type: "text",
            text: {
              preview_url: false,
              body: text,
            },
          }),
          signal: abort.signal,
          redirect: "error",
        },
      );
    } catch (error) {
      throw new WhatsAppSendError(
        "Meta network request failed.",
        "uncertain",
      );
    }

    let data: MetaSendResponse;

    try {
      data = (await response.json()) as MetaSendResponse;
    } catch {
      throw new WhatsAppSendError(
        "Unable to parse Meta response.",
        "uncertain",
        response.status,
      );
    }

    if (!response.ok) {
      throw new WhatsAppSendError(
        "Meta rejected the reply.",
        "rejected",
        response.status,
        data.error?.code,
        data.error?.error_subcode,
        data.error?.fbtrace_id,
      );
    }

    const messageId = data.messages?.[0]?.id;

    if (!messageId) {
      throw new WhatsAppSendError(
        "Meta returned no message ID.",
        "uncertain",
        response.status,
      );
    }

    return messageId;
  } finally {
    clearTimeout(timeout);
  }
}
