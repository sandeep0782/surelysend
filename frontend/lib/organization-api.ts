const API_URL = "/api/proxy";

// ============================================================
// TYPES
// ============================================================

export type OrganizationStatus = "inactive" | "active" | "suspended";

export interface Organization {
  _id: string;
  name: string;
  slug: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  status: OrganizationStatus;
  metaPortfolioConnected?: boolean;
  whatsappStatus?: "connected" | "pending" | "disconnected" | "error";
  createdAt: string;
  updatedAt: string;
}

// Status is not included in create/edit form data.
export type OrganizationInput = Pick<
  Organization,
  "name" | "slug" | "email" | "phone" | "website" | "address"
>;

// ============================================================
// API REQUEST HELPER
// ============================================================

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected server response (${response.status})`);
  }

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || `API request failed (${response.status})`,
    );
  }

  return result as T;
}

// ============================================================
// ORGANIZATION API
// ============================================================

export const organizationApi = {
  // GET /api/organizations
  async list() {
    const result = await request<{
      success: boolean;
      organizations: Organization[];
      total: number;
    }>("/organizations");

    return result.organizations;
  },

  // POST /api/organizations
  // Backend creates new organizations as inactive.
  async create(data: OrganizationInput) {
    const result = await request<{
      success: boolean;
      organization: Organization;
    }>("/organizations", {
      method: "POST",
      body: JSON.stringify(data),
    });

    return result.organization;
  },

  // GET /api/organizations/:id
  async get(id: string) {
    const result = await request<{
      success: boolean;
      organization: Organization;
    }>(`/organizations/${encodeURIComponent(id)}`);

    return result.organization;
  },

  // PATCH /api/organizations/:id
  // Updates business information, not status.
  async update(id: string, data: Partial<OrganizationInput>) {
    const result = await request<{
      success: boolean;
      organization: Organization;
    }>(`/organizations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });

    return result.organization;
  },

  // PATCH /api/organizations/:id/status
  // Requires a matching backend route.
  async changeStatus(id: string, status: OrganizationStatus) {
    const result = await request<{
      success: boolean;
      message: string;
      organization: Organization;
    }>(`/organizations/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });

    return result.organization;
  },

  // DELETE /api/organizations/:id
  async remove(id: string) {
    return request<{
      success: boolean;
      message: string;
    }>(`/organizations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
