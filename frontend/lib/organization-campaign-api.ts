import type { Campaign, CreateCampaignInput } from "./campaign-api";

const API_URL = "/api/proxy/organization-campaigns";

export const organizationCampaignApi = {
  async create(input: Omit<CreateCampaignInput, "organization">) {
    const response = await fetch(API_URL, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to create organization campaign"
      );
    }

    return result;
  },


  async list(page = 1, limit = 10) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });

    const response = await fetch(`${API_URL}?${params}`, {
      credentials: "include",
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load campaigns");
    }

    return result as {
      success: boolean;
      campaigns: Campaign[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    };
  },

  async delete(campaignId: string) {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to delete campaign");
    }

    return result;
  },

  async control(
    campaignId: string,
    action: "pause" | "resume" | "stop",
  ) {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}/control/${action}`,
      {
        method: "POST",
        credentials: "include",
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to control campaign");
    }

    return result;
  },

  async trigger(campaignId: string, expectedMode: "live" | "dry_run") {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}/trigger`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedMode }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to start campaign");
    }

    return result as {
      success: boolean;
      message: string;
      runId: string;
      runNumber: number;
      totalRecipients: number;
    };
  },

  async executionPreview(campaignId: string) {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}/execution-preview`,
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load execution preview");
    }

    return result as {
      success: boolean;
      preview: {
        campaignId: string;
        senderType: "cloud-api" | "qr-session";
        status: string;
        totalRecipients: number;
        mode: "dry_run" | "live";
        canStart: boolean;
        hasActiveRun: boolean;
      };
    };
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
      `${API_URL}/${encodeURIComponent(campaignId)}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to update organization campaign",
      );
    }

    return result;
  },

  async getReport(campaignId: string) {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}/reports`,
      { credentials: "include", cache: "no-store" }
    );
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Unable to load campaign report");
    }
    return result as import("./campaign-api").CampaignReportResponse;
  },

  async getCampaign(campaignId: string) {
    const response = await fetch(
      `${API_URL}/${encodeURIComponent(campaignId)}`,
      { credentials: "include", cache: "no-store" }
    );
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Unable to load campaign");
    }
    return result as Awaited<ReturnType<
      typeof import("./campaign-api").campaignApi.getCampaign
    >>;
  },
};
