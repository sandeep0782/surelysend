const API_URL = "/api/proxy";

export interface Campaign {
  _id: string;
  name?: string;
  title?: string;
  status: string;
  senderType?: "cloud-api" | "qr-session";
  latestRun?: {
    status: string;
    mode: "dry_run" | "live";
    nextSendAt?: string | null;
    qrProcessingStartedAt?: string | null;
    qrProcessingRecipient?: string | null;
  } | null;
  totalRecipients: number;
  createdAt: string;
  organization?: {
    _id: string;
    name: string;
  };
}

export interface CreateCampaignInput {
  templateVariables?: string[];
  headerTextVariables?: string[];
  headerImageUrl?: string;
  productUrl?: string;
  organization: string;
  senderType?: "cloud-api" | "qr-session";
  whatsAppAccount?: string;
  whatsAppQrConnection?: string;
  name: string;
  description?: string;
  templateName?: string;
  messageText?: string;
  languageCode: string;
}

export interface CampaignRunReport {
  runId: string;
  mode?: string;
  status: string;
  createdAt: string;
  totalRecipients: number;
  pending: number;
  queued: number;
  sendUnknown: number;
  progressPercent: number;
  sending: number;
  simulated: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
}

export interface CampaignReportResponse {
  success: boolean;
  campaignId: string;
  totalRuns: number;
  runs: CampaignRunReport[];
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `API request failed (${response.status})`,
    );
  }

  return result as T;
}

export const campaignApi = {
  async create(input: CreateCampaignInput) {
    const response = await fetch(`${API_URL}/campaigns`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || `Create failed (${response.status})`);
    }

    return result as {
      success: boolean;
      campaign: Campaign;
      message: string;
    };
  },

  async list(page = 1, limit = 100) {
    return request<{
      success: boolean;
      campaigns: Campaign[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    }>(`/campaigns?page=${page}&limit=${limit}`);
  },

  async control(
    campaignId: string,
    action: "pause" | "resume" | "stop"
  ) {
    const response = await fetch(
      `${API_URL}/campaigns/${encodeURIComponent(campaignId)}/control/${action}`,
      {
        method: "POST",
        credentials: "include",
      }
    );
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Campaign control failed");
    }
    return result as { success: boolean; status: string };
  },

  async executionPreview(campaignId: string) {
    const response = await fetch(
      `${API_URL}/campaigns/${encodeURIComponent(campaignId)}/execution-preview`,
      {
        credentials: "include",
        cache: "no-store",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to check execution mode");
    }

    if (
      result.preview?.mode !== "live" &&
      result.preview?.mode !== "dry_run"
    ) {
      throw new Error("Invalid campaign execution mode");
    }

    return result as {
      success: boolean;
      preview: {
        mode: "live" | "dry_run";
        canStart: boolean;
      };
    };
  },

  async trigger(
    campaignId: string,
    expectedMode?: "live" | "dry_run"
  ) {
    const response = await fetch(
      `${API_URL}/campaigns/${encodeURIComponent(campaignId)}/trigger`,
      {
        method: "POST",
        credentials: "include",
        ...(expectedMode ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expectedMode }),
        } : {}),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to trigger campaign");
    }

    return result as {
      success: boolean;
      message: string;
      runId: string;
      runNumber: number;
      totalRecipients: number;
    };
  },

  async getCampaign(campaignId: string) {
    return request<{
      success: boolean;
      campaign: {
        _id: string;
        name: string;
        description?: string;
        senderType?: "cloud-api" | "qr-session";
        templateName: string;
        messageText?: string;
        languageCode: string;
        templateVariables?: string[];
        headerTextVariables?: string[];
        headerImageUrl?: string;
  productUrl?: string;
        status: string;
        organization: { _id: string; name: string };
        whatsAppAccount?: {
          _id: string;
          name: string;
          displayPhoneNumber: string;
        } | null;
        whatsAppQrConnection?: string | {
          _id: string;
          name: string;
          displayPhoneNumber?: string;
          status: string;
        } | null;
      };
    }>(`/campaigns/${encodeURIComponent(campaignId)}`);
  },

  async update(
    campaignId: string,
    input: {
      templateVariables?: string[];
      headerImageUrl?: string;
  productUrl?: string;
      whatsAppAccount?: string;
      whatsAppQrConnection?: string;
      messageText?: string;
      name: string;
      description: string;
      templateName?: string;
      languageCode?: string;
      headerTextVariables?: string[];
    },
  ) {
    const response = await fetch(
      `${API_URL}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to update campaign");
    }

    return result;
  },

  async delete(campaignId: string) {
    const response = await fetch(
      `${API_URL}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to delete campaign");
    }

    return result as {
      success: boolean;
      message: string;
    };
  },

  async getReport(campaignId: string) {
    return request<CampaignReportResponse>(
      `/campaigns/${encodeURIComponent(campaignId)}/reports`,
    );
  },
};
