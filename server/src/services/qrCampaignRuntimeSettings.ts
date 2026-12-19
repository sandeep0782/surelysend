import {
  PlatformSettings,
  DEFAULT_QR_CAMPAIGN_SETTINGS,
} from "../models/PlatformSettings.js";

import { QR_CAMPAIGN_SETTINGS_BOUNDS as B } from "./qrCampaignSettingsBounds";

export interface EffectiveQrCampaignSettings {
  maxRecipientsPerCampaign: number;
  sendIntervalMs: number;
  maxRecipientsPerDay: number;
}

function safeInteger(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value)
  ) {
    return fallback;
  }

  return Math.max(minimum, Math.min(maximum, value));
}

export async function getEffectiveQrCampaignSettings():
  Promise<EffectiveQrCampaignSettings> {
  let saved: {
    maxRecipientsPerCampaign?: number;
    sendIntervalSeconds?: number;
    maxRecipientsPerDay?: number;
  } | undefined;

  try {
    const doc = await PlatformSettings.findById("global")
      .select("qrCampaignSettings")
      .lean() as {
        qrCampaignSettings?: typeof saved;
      } | null;

    saved = doc?.qrCampaignSettings;
  } catch (error) {
    console.error(
      "[QR SETTINGS] Database unavailable; using safe defaults",
      error,
    );
  }

  return {
    maxRecipientsPerCampaign: safeInteger(
      saved?.maxRecipientsPerCampaign,
      DEFAULT_QR_CAMPAIGN_SETTINGS.maxRecipientsPerCampaign,
      B.maxRecipientsPerCampaign.min,
      B.maxRecipientsPerCampaign.max,
    ),
    sendIntervalMs: safeInteger(
      saved?.sendIntervalSeconds,
      DEFAULT_QR_CAMPAIGN_SETTINGS.sendIntervalSeconds,
      B.sendIntervalSeconds.min,
      B.sendIntervalSeconds.max,
    ) * 1000,
    maxRecipientsPerDay: safeInteger(
      saved?.maxRecipientsPerDay,
      DEFAULT_QR_CAMPAIGN_SETTINGS.maxRecipientsPerDay,
      B.maxRecipientsPerDay.min,
      B.maxRecipientsPerDay.max,
    ),
  };
}
