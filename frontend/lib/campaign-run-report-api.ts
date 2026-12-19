export type DeliveryStatus =
  | "pending"
  | "queued"
  | "sending"
  | "send_unknown"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped";

export interface RunRecipient {
  _id: string;
  phoneNumber: string;
  name: string;
  status: DeliveryStatus;
  metaMessageId?: string;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  failureReason?: string;
  createdAt: string;
}

export interface RunRecipientReport {
  success: boolean;
  campaignId: string;
  runId: string;
  recipients: RunRecipient[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const API_URL = "/api/proxy";

export const campaignRunReportApi = {
  async list(
    campaignId: string,
    runId: string,
    page = 1,
    status = "",
    phone = "",
    organizationMode = false,
  ): Promise<RunRecipientReport> {
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
    });

    if (status) params.set("status", status);
    if (phone) params.set("phone", phone);

    const response = await fetch(
      `${API_URL}/${organizationMode ? "organization-campaigns" : "campaigns"}/${encodeURIComponent(campaignId)}/runs/${encodeURIComponent(runId)}/recipients?${params}`,
      {
        credentials: "include",
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to load delivery report",
      );
    }

    return result as RunRecipientReport;
  },
};
