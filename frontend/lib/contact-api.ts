const API_URL = "/api/proxy";

export interface Contact {
  _id: string;
  organization: string;
  phoneNumber: string;
  email?: string;
  gender?: string;
  city?: string;
  state?: string;
  name: string;
  isActive: boolean;

  subscriptionEnabled?: boolean;
  consentStatus?: "pending" | "opted_in" | "opted_out";
  optedIn?: boolean;
  optInSource?: string;
  optedInAt?: string | null;
  optedOutAt?: string | null;
  optOutReason?: string;
  optOutSource?: string;
  createdAt: string;
}

export interface ContactListResponse {
  success: boolean;
  contacts: Contact[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || `Request failed (${response.status})`);
  }

  return result as T;
}

export const contactApi = {
  list(params: {
    organizationId?: string;
    page?: number;
    limit?: number;
    search?: string;
  } = {}) {
    const query = new URLSearchParams();

    if (params.organizationId) {
      query.set("organizationId", params.organizationId);
    }

    query.set("page", String(params.page || 1));
    query.set("limit", String(params.limit || 20));

    if (params.search) {
      query.set("search", params.search);
    }

    return request<ContactListResponse>(`/contacts?${query}`);
  },

  create(input: {
    organizationId?: string;
    phoneNumber: string;
    name?: string;
    email?: string;
    gender?: string;
    city?: string;
    state?: string;
    optedIn?: boolean;
    optInSource?: string;
    optedInAt?: string;
    withdrawWhatsAppPermission?: true;
  }) {
    return request<{ success: boolean; contact: Contact }>(
      "/contacts",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...input,
        }),
      },
    );
  },

  update(
    id: string,
    input: {
      name?: string;
      phoneNumber?: string;
      email?: string;
      gender?: string;
      city?: string;
      state?: string;
    optedIn?: boolean;
    optInSource?: string;
    optedInAt?: string;
    withdrawWhatsAppPermission?: true;
    },
  ) {
    return request<{ success: boolean; contact: Contact }>(
      `/contacts/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      },
    );
  },

  delete(id: string) {
    return request<{ success: boolean; message: string }>(
      `/contacts/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  },

  import(file: File, organizationId?: string) {
    const formData = new FormData();
    formData.append("file", file);

    if (organizationId) {
      formData.append("organizationId", organizationId);
    }

    return request<{ success: boolean; message: string }>(
      "/contacts/import",
      {
        method: "POST",
        body: formData,
      },
    );
  },
};
