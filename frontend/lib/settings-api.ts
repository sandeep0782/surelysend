export interface PlatformSettings {
  platformName: string;
  timezone: string;
  language: string;
  dateFormat: string;
}

async function request(
  method: "GET" | "PATCH",
  data?: PlatformSettings
): Promise<PlatformSettings> {
  const response = await fetch("/api/proxy/settings", {
    method,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(`Unexpected server response (${response.status})`);
  }

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Settings request failed");
  }

  return result.settings as PlatformSettings;
}

export const settingsApi = {
  get: () => request("GET"),
  update: (data: PlatformSettings) =>
    request("PATCH", {
      platformName: data.platformName,
      timezone: data.timezone,
      language: data.language,
      dateFormat: data.dateFormat,
    }),
};
