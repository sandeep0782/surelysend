const API_URL = "/api/proxy/meta-app-connections";

export interface MetaAppConnection {
  _id: string;
  organization: string | {
    _id: string;
    name: string;
    slug?: string;
    status?: string;
  };
  appName: string;
  metaAppId: string;
  webhookKey: string;
  callbackPath: string;
  status: "pending" | "verified" | "error";
  webhookVerifiedAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMetaAppInput {
  organization: string;
  appName: string;
  metaAppId: string;
  appSecret: string;
}

interface ConnectionResponse {
  success: boolean;
  message?: string;
  connection: MetaAppConnection;
  webhookVerifyToken?: string;
}

async function request<T>(
  path = "",
  options: RequestInit = {},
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

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || "Meta App request failed.",
    );
  }

  return result as T;
}

export const metaAppConnectionApi = {
  list: (organizationId?: string) =>
    request<{
      success: boolean;
      connections: MetaAppConnection[];
    }>(
      organizationId
        ? `?organization=${encodeURIComponent(organizationId)}`
        : "",
    ),

  get: (id: string) =>
    request<ConnectionResponse>(
      `/${encodeURIComponent(id)}`,
    ),

  create: (input: CreateMetaAppInput) =>
    request<ConnectionResponse>("", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (
    id: string,
    input: { appName?: string; isActive?: boolean },
  ) =>
    request<ConnectionResponse>(
      `/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),

  rotateSecret: (id: string, appSecret: string) =>
    request<{ success: boolean; message: string }>(
      `/${encodeURIComponent(id)}/app-secret`,
      {
        method: "PATCH",
        body: JSON.stringify({ appSecret }),
      },
    ),

  rotateWebhookToken: (id: string) =>
    request<ConnectionResponse>(
      `/${encodeURIComponent(id)}/rotate-webhook-token`,
      { method: "POST" },
    ),

  configureDiscoveryToken: (
    id: string,
    accessToken: string,
  ) =>
    request<{ success: boolean; message: string }>(
      `/${encodeURIComponent(id)}/discovery-token`,
      {
        method: "PATCH",
        body: JSON.stringify({ accessToken }),
      },
    ),
};
