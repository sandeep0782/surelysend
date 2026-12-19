/**
 * Central validation boundaries for QR campaign settings.
 * Live QR testing remains restricted to authorized recipients.
 */
export const QR_CAMPAIGN_SETTINGS_BOUNDS = {
  maxRecipientsPerCampaign: { min: 1, max: 100000 },
  sendIntervalSeconds: { min: 30, max: 3600 },
  maxRecipientsPerDay: { min: 1, max: 100 },
} as const;

export function isValidQrCampaignSetting(
  key: keyof typeof QR_CAMPAIGN_SETTINGS_BOUNDS,
  value: unknown,
): boolean {
  const bounds = QR_CAMPAIGN_SETTINGS_BOUNDS[key];

  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= bounds.min &&
    value <= bounds.max
  );
}
