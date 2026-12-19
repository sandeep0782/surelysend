const API_URL = "/api/proxy";

export type UserRole =
  | "super-admin"
  | "organization-admin"
  | "campaign-manager"
  | "viewer";

export type UserStatus = "inactive" | "active" | "suspended";

export interface UserOrganization {
  _id: string;
  name: string;
  slug: string;
  status: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  organization: UserOrganization | string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
  organization?: string | null;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
  organization?: string | null;
}

export interface UsersListResponse {
  success: boolean;
  users: User[];
  total: number;
}

export interface UserResponse {
  success: boolean;
  message?: string;
  user: User;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected server response (${response.status})`);
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data as T;
}

export const userApi = {
  list: () => request<UsersListResponse>("/users"),

  get: (id: string) =>
    request<UserResponse>(`/users/${encodeURIComponent(id)}`),

  create: (input: CreateUserInput) =>
    request<UserResponse>("/users", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: string, input: UpdateUserInput) =>
    request<UserResponse>(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  resetPassword: (id: string, password: string) =>
    request<{ success: boolean; message: string }>(
      `/users/${encodeURIComponent(id)}/reset-password`,
      {
        method: "PATCH",
        body: JSON.stringify({ password }),
      },
    ),

  changeStatus: (id: string, status: UserStatus) =>
    request<UserResponse>(`/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  remove: (id: string) =>
    request<{ success: boolean; message: string }>(
      `/users/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      },
    ),
};
