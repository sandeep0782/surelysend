import WhatsAppAccount from "../models/WhatsAppAccount";
import { decryptWhatsAppToken } from "./metaWhatsAppService";
import { assertMetaAppEligible } from "./metaAppEligibilityService";

interface TemplateComponent {
  type: string;
  format?: string;
  text?: string;
  buttons?: Array<{
    type: string;
    text?: string;
    url?: string;
  }>;
}

interface MetaTemplate {
  name: string;
  language: string;
  status: string;
  components: TemplateComponent[];
}

interface CampaignTemplateConfig {
  organizationId: string;
  accountId: string;
  templateName: string;
  languageCode: string;
  templateVariables: string[];
  headerTextVariables: string[];
  headerImageUrl: string;
}

function countVariables(text = ""): number {
  const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)];
  const indexes = [...new Set(matches.map((m) => Number(m[1])))];

  if (!indexes.length) return 0;

  const max = Math.max(...indexes);

  if (indexes.length !== max || indexes.some((n) => n < 1)) {
    throw new Error("Invalid template placeholder numbering.");
  }

  return max;
}

function validateValues(
  values: string[],
  expected: number,
  label: string,
): void {
  if (values.length !== expected) {
    throw new Error(
      `${label} expects ${expected} parameters, received ${values.length}.`,
    );
  }

  if (values.some((value) => !value?.trim())) {
    throw new Error(`${label} contains empty parameters.`);
  }
}

export async function validateCampaignTemplate(
  config: CampaignTemplateConfig,
): Promise<string> {
  const account = await WhatsAppAccount.findOne({
    _id: config.accountId,
    organization: config.organizationId,
    status: "connected",
    isActive: true,
  }).select("+accessTokenEncrypted +accessTokenIv +accessTokenAuthTag");

  if (!account) {
    throw new Error("Connected WhatsApp account not found.");
  }

  await assertMetaAppEligible(account);

  const token = decryptWhatsAppToken(account);
  const version = process.env.META_GRAPH_API_VERSION || "v23.0";

  let next: string | null =
    `https://graph.facebook.com/${version}/${account.wabaId}` +
    "/message_templates?fields=name,language,status,components&limit=100";

  let matchedTemplate: MetaTemplate | undefined;
  let pages = 0;

  while (next && pages < 20) {
    pages++;

    const response = await fetch(next, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(
        `Unable to verify approved Meta template (HTTP ${response.status}).`,
      );
    }

    const data = (await response.json()) as {
      data?: MetaTemplate[];
      paging?: { next?: string };
    };

    matchedTemplate = data.data?.find(
      (template) =>
        template.name === config.templateName &&
        template.language === config.languageCode &&
        template.status === "APPROVED",
    );

    if (matchedTemplate) break;

    const candidate = data.paging?.next;

    if (!candidate) {
      next = null;
      continue;
    }

    const url = new URL(candidate);

    if (url.protocol !== "https:" || url.hostname !== "graph.facebook.com") {
      throw new Error("Invalid Meta pagination URL.");
    }

    next = url.toString();
  }

  if (!matchedTemplate) {
    throw new Error(
      `Approved Meta template not found: ${config.templateName} (${config.languageCode}).`,
    );
  }

  const components = matchedTemplate.components || [];

  const header = components.find((component) => component.type === "HEADER");

  const body = components.find((component) => component.type === "BODY");

  const buttons = components.find((component) => component.type === "BUTTONS");

  const bodyCount = countVariables(body?.text);
  validateValues(config.templateVariables, bodyCount, "BODY");

  const headerFormat = header?.format?.toUpperCase();

  if (!header) {
    validateValues(config.headerTextVariables, 0, "HEADER");

    if (config.headerImageUrl.trim()) {
      throw new Error("Template does not support an image header.");
    }
  } else if (headerFormat === "TEXT") {
    const headerCount = countVariables(header.text);

    validateValues(config.headerTextVariables, headerCount, "HEADER");

    if (config.headerImageUrl.trim()) {
      throw new Error("TEXT header cannot include an image URL.");
    }
  } else if (headerFormat === "IMAGE") {
    validateValues(config.headerTextVariables, 0, "HEADER");

    if (!/^https:\/\/\S+$/i.test(config.headerImageUrl.trim())) {
      throw new Error("IMAGE header requires a publicly accessible HTTPS URL.");
    }
  } else {
    throw new Error(
      `Unsupported template header format: ${headerFormat || "unknown"}.`,
    );
  }

  if (
    buttons?.buttons?.some(
      (button) =>
        button.type?.toUpperCase() === "URL" &&
        /\{\{\d+\}\}/.test(button.url || ""),
    )
  ) {
    throw new Error("Dynamic URL button parameters are not supported.");
  }

  return renderInboxTemplateText(components, config.templateVariables, config.headerTextVariables);
}

// Freeze the validated content at send time. Replace variables in one pass
// so a literal {{2}} inside a customer's supplied value is not substituted.
export function renderInboxTemplateText(
  components: TemplateComponent[],
  bodyValues: string[],
  headerValues: string[],
): string {
  const replace = (text: string, values: string[]) =>
    text.replace(/\{\{(\d+)\}\}/g, (token, index) => values[Number(index) - 1] ?? token);
  const parts: string[] = [];
  for (const type of ["HEADER", "BODY", "FOOTER", "BUTTONS"]) {
    const component = components.find(item => item.type === type);
    if (!component) continue;
    if (type === "HEADER" && component.format === "IMAGE") parts.push("[Image header]");
    else if (type === "BUTTONS") {
      for (const button of component.buttons || []) if (button.text) parts.push(button.text);
    } else if (component.text) {
      parts.push(type === "FOOTER" ? component.text :
        replace(component.text, type === "HEADER" ? headerValues : bodyValues));
    }
  }
  return parts.join("\n\n").trim();
}
