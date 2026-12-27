export interface EmailCampaignInput {
  executionMode?: "dry_run" | "live";
  sender?: string | null;
  template?: string | null;
  name: string;
  description: string;
  subject: string;
  html: string;
  text: string;
  dailySendLimit: number;
}

export interface EmailCampaign extends EmailCampaignInput {
  scheduledAt?: string | null;
  scheduleError?: string;
  _id: string;
  status: string;
  executionMode: "dry_run" | "live";
  totalRecipients?: number;
  createdAt: string;
}

export interface EmailContact {
  _id: string;
  name: string;
  email: string;
}

export interface PageData {
  total: number;
  page: number;
  pageSize: number;
}

export type EmailContactSource = "shared" | "audience";

export async function emailRequest<T>(
  organizationId: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  const response = await fetch(
    "/api/proxy/email-campaigns/admin/" +
    encodeURIComponent(organizationId) + path,
    {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Email campaign request failed.");
  }

  return result.data as T;
}

export function emailMutation(
  method: "POST" | "PATCH" | "DELETE",
  body: unknown
): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export interface EmailCampaignRun {
  _id: string;
  runNumber: number;
  mode: "dry_run" | "live";
  status: string;
  totalRecipients: number;
  simulatedCount: number;
  uncertainCount?: number;
  cancelledCount?: number;
  lastError?: string;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  bouncedCount: number;
  skippedCount: number;
  openedCount: number;
  clickedCount: number;
  repliedCount?: number;
  reportedBounceCount?: number;
  createdAt: string;
  completedAt?: string | null;
}

export interface EmailRunRecipient {
  _id: string;
  name: string;
  email: string;
  status: string;
  errorMessage: string;
  sentAt?: string | null;
  deliveredAt?: string | null;
  openedAt?: string | null;
  clickedAt?: string | null;
  repliedAt?: string | null;
  bounceReportedAt?: string | null;
}

export interface EmailSender {
  _id: string;
  name: string;
  fromName: string;
  fromEmail: string;
  provider: "smtp" | "api";
  verificationStatus: "pending" | "verified" | "failed";
  enabled: boolean;
}

export interface EmailAdvancedCard {
  imagePosition: "left" | "right" | "top" | "bottom";
  imageWidth: number;
  alignment: "left" | "center" | "right";
  verticalAlignment: "top" | "middle" | "bottom";
  description: string;
  buttonText: string;
  backgroundColor: string;
  textColor: string;
  headingColor: string;
  buttonColor: string;
  buttonTextColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
  gap: number;
  headingSize: number;
  textSize: number;
  fontFamily: "Arial" | "Georgia" | "Verdana" | "Tahoma";
  headingBold: boolean;
  showPrice: boolean;
  showButton: boolean;
}

export interface EmailBlockAppearance {
  backgroundColor?: string;
  textColor?: string;
  fontFamily?: "Arial" | "Georgia" | "Verdana" | "Tahoma";
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  letterSpacing?: number;
  alignment?: "left" | "center" | "right";
  paddingX?: number;
  paddingY?: number;
  imageWidth?: number;
  cornerRadius?: number;
}

export interface EmailDesignBlock {
  appearance?: EmailBlockAppearance;
  catalogDisplay?: {
    showPrice: boolean;
    showMrp: boolean;
    showDiscount: boolean;
  };
  hideProductButton?: boolean;
  dynamicCollection?: {
    collectionId: string;
    productCount: number;
    columns: 1 | 2 | 3;
    showPrice: boolean;
    showMrp: boolean;
    showDiscount: boolean;
    showButton: boolean;
  };
  catalogProductId?: string;
  catalogCollectionId?: string;
  catalogSnapshot?: {
    sellingPrice: number;
    mrp: number | null;
    currency: string;
  };
  advancedCard?: EmailAdvancedCard;
  id: string;
  type: "heading" | "text" | "image" |
        "button" | "divider" | "product" | "advanced_card" | "dynamic_collection";
  content: string;
  image: string;
  link: string;
  price: string;
  mrp?: string;
  columns?: 1 | 2 | 3;
  color: string;
}

export interface EmailTemplate {
  templateType?: "custom" | "dynamic";
  designBlocks?: EmailDesignBlock[];
  _id: string;
  name: string;
  subject: string;
  html?: string;
  text?: string;
  isActive: boolean;
}

export interface EmailConfiguration {
  senders: EmailSender[];
  templates: EmailTemplate[];
}
