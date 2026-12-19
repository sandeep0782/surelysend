export const QR_CAMPAIGN_CONFIG = Object.freeze({
  // Five minutes between recipients
  sendIntervalMs: 30 * 1000,

  // Maximum 100 recipients per QR connection per UTC day
  maxRecipientsPerDay: 100,

  // Initial implementation never sends real QR campaign messages
  dryRun: true,

  // Live QR sending requires explicit authorization.
  // Keep disabled until the live worker passes testing.
  liveEnabled: process.env.QR_CAMPAIGN_LIVE_ENABLED === "true",

  // Number of recipients processed in one scheduler cycle
  batchSize: 1,

  // Check for scheduled work every 5 seconds
  pollIntervalMs: 5000,
});

export function getQrCampaignDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getNextQrCampaignDay(date = new Date()): Date {
  const next = new Date(date);
  next.setUTCHours(24, 0, 0, 0);
  return next;
}
