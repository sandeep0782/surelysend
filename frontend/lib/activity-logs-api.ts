export interface ActivityLog {
  _id: string;
  actor: {
    _id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  action: string;
  resourceType: string;
  resourceId: string;
  description: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityLogsResponse {
  success: boolean;
  logs: ActivityLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function getActivityLogs(params: {
  page?: number;
  limit?: number;
  action?: string;
  resourceType?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<ActivityLogsResponse> {
  const query = new URLSearchParams();

  query.set("page", String(params.page ?? 1));
  query.set("limit", String(params.limit ?? 20));

  if (params.action) query.set("action", params.action);
  if (params.resourceType) {
    query.set("resourceType", params.resourceType);
  }

  if (params.fromDate) query.set("fromDate", params.fromDate);
  if (params.toDate) query.set("toDate", params.toDate);

  const response = await fetch(
    `/api/proxy/activity-logs?${query.toString()}`,
    {
      credentials: "include",
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Unable to load activity logs");
  }

  return result as ActivityLogsResponse;
}
