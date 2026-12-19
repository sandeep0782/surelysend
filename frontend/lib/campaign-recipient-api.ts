const API_URL = "/api/proxy";

export interface CampaignRecipient {
  _id: string;
  phoneNumber: string;
  name: string;
  optedIn: boolean;
  optInSource: string;
  optedInAt: string;
  status: string;
  createdAt: string;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  failureReason?: string | null;
}

export interface NewCampaignRecipient {
  phoneNumber: string;
  name?: string;
  optedIn: true;
  optInSource: string;
  optedInAt: string;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `API request failed (${response.status})`
    );
  }

  return result as T;
}

export interface CampaignImportResult {
  success: boolean;
  message: string;
  totalRows: number;
  validUnique: number;
  inserted: number;
  duplicates: number;
  invalid: number;
  totalRecipients: number;
}

export function createCampaignRecipientApi(
  basePath: "/campaigns" | "/organization-campaigns" = "/campaigns"
) {
  return {
  fromContacts(campaignId: string, contactIds: string[]) {
    return request<{
      success: boolean;
      message: string;
      eligible: number;
      inserted: number;
      duplicates: number;
      totalRecipients: number;
    }>(
      `${basePath}/${encodeURIComponent(campaignId)}/recipients/from-contacts`,
      {
        method: "POST",
        body: JSON.stringify({ contactIds }),
      }
    );
  },

  async importFile(campaignId: string, file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(
      `${API_URL}${basePath}/${encodeURIComponent(campaignId)}/recipients/import`,
      {
        method: "POST",
        credentials: "include",
        body: formData,
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || `Import failed (${response.status})`
      );
    }

    return result as CampaignImportResult;
  },


  list(campaignId: string, page = 1) {
    return request<{
      success: boolean;
      recipients: CampaignRecipient[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    }>(
      `${basePath}/${encodeURIComponent(campaignId)}/recipients?page=${page}&limit=20`
    );
  },

  update(
    campaignId: string,
    recipientId: string,
    data: { name: string; phoneNumber: string }
  ) {
    return request<{
      success: boolean;
      message: string;
      recipient: CampaignRecipient;
    }>(
      `${basePath}/${encodeURIComponent(campaignId)}/recipients/${encodeURIComponent(recipientId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      }
    );
  },

  delete(campaignId: string, recipientId: string) {
    return request<{
      success: boolean;
      message: string;
      totalRecipients: number;
    }>(
      `${basePath}/${encodeURIComponent(campaignId)}/recipients/${encodeURIComponent(recipientId)}`,
      { method: "DELETE" }
    );
  },

  add(campaignId: string, recipients: NewCampaignRecipient[]) {
    return request<{ success: boolean; message?: string }>(
      `${basePath}/${encodeURIComponent(campaignId)}/recipients`,
      {
        method: "POST",
        body: JSON.stringify({ recipients }),
      }
    );
  },
};
}

export const campaignRecipientApi = createCampaignRecipientApi();
export const organizationCampaignRecipientApi =
  createCampaignRecipientApi("/organization-campaigns");
