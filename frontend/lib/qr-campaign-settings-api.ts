export interface QrCampaignSettings {
  maxRecipientsPerCampaign: number;
  sendIntervalSeconds: number;
  maxRecipientsPerDay: number;
}

async function request(
  method: "GET" | "PATCH",
  data?: QrCampaignSettings,
): Promise<QrCampaignSettings> {
  const response = await fetch("/api/proxy/settings/qr-campaign", {
    method,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "QR settings request failed");
  }
  return result.settings as QrCampaignSettings;
}

export const qrCampaignSettingsApi = {
  get: () => request("GET"),
  update: (data: QrCampaignSettings) => request("PATCH", data),
};
