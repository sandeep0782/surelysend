import { Types } from "mongoose";
import { OrganizationQrSettings } from "../models/OrganizationQrSettings.js";
import { DEFAULT_QR_CAMPAIGN_SETTINGS } from "../models/PlatformSettings.js";
import { QR_CAMPAIGN_SETTINGS_BOUNDS as B } from "./qrCampaignSettingsBounds.js";

export interface EffectiveOrganizationQrSettings {
  maxRecipientsPerCampaign: number;
  sendIntervalMs: number;
  maxRecipientsPerDay: number;
  planCode: string;
  defaultQrMessageFormat: "image-with-caption" | "product-preview";
}

export async function getOrganizationQrSettings(
  organizationId: string,
): Promise<EffectiveOrganizationQrSettings> {
  if (!Types.ObjectId.isValid(organizationId)) {
    throw new Error("Invalid organization ID");
  }

  const saved = (await OrganizationQrSettings.findOne({
    organization: organizationId,
  }).lean()) as {
    maxRecipientsPerCampaign?: number;
    sendIntervalSeconds?: number;
    maxRecipientsPerDay?: number;
    planCode?: string;
    defaultQrMessageFormat?: "image-with-caption" | "product-preview";
  } | null;

  function bounded(
    value: unknown,
    fallback: number,
    min: number,
    max: number,
  ): number {
    if (typeof value !== "number" || !Number.isInteger(value)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, value));
  }

  return {
    maxRecipientsPerCampaign: bounded(
      saved?.maxRecipientsPerCampaign,
      DEFAULT_QR_CAMPAIGN_SETTINGS.maxRecipientsPerCampaign,
      B.maxRecipientsPerCampaign.min,
      B.maxRecipientsPerCampaign.max,
    ),
    sendIntervalMs:
      bounded(
        saved?.sendIntervalSeconds,
        DEFAULT_QR_CAMPAIGN_SETTINGS.sendIntervalSeconds,
        B.sendIntervalSeconds.min,
        B.sendIntervalSeconds.max,
      ) * 1000,
    maxRecipientsPerDay: bounded(
      saved?.maxRecipientsPerDay,
      DEFAULT_QR_CAMPAIGN_SETTINGS.maxRecipientsPerDay,
      B.maxRecipientsPerDay.min,
      B.maxRecipientsPerDay.max,
    ),
    planCode: saved?.planCode || "unassigned",
    defaultQrMessageFormat:
      saved?.defaultQrMessageFormat === "product-preview"
        ? "product-preview"
        : "image-with-caption",
  };
}

/**
 * Strict settings reader for live QR campaign execution.
 *
 * Unlike getOrganizationQrSettings(), this function never
 * supplies default limits for an unconfigured organization.
 *
 * Missing, invalid, or unavailable settings prevent sending.
 */
export async function getRequiredOrganizationQrSettings(
  organizationId: string,
): Promise<EffectiveOrganizationQrSettings> {
  if (!Types.ObjectId.isValid(organizationId)) {
    throw new Error("QR_ORGANIZATION_INVALID");
  }

  const saved = (await OrganizationQrSettings.findOne({
    organization: organizationId,
  }).lean()) as {
    maxRecipientsPerCampaign?: number;
    sendIntervalSeconds?: number;
    maxRecipientsPerDay?: number;
    planCode?: string;
    defaultQrMessageFormat?: "image-with-caption" | "product-preview";
  } | null;

  if (!saved) {
    throw new Error("QR_ORGANIZATION_SETTINGS_NOT_CONFIGURED");
  }

  const values = {
    maxRecipientsPerCampaign: saved.maxRecipientsPerCampaign,
    sendIntervalSeconds: saved.sendIntervalSeconds,
    maxRecipientsPerDay: saved.maxRecipientsPerDay,
  };

  for (const key of Object.keys(values) as Array<keyof typeof values>) {
    const value = values[key];
    const bounds = B[key];

    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < bounds.min ||
      value > bounds.max
    ) {
      throw new Error("QR_ORGANIZATION_SETTINGS_INVALID");
    }
  }

  return {
    maxRecipientsPerCampaign: values.maxRecipientsPerCampaign!,
    sendIntervalMs: values.sendIntervalSeconds! * 1000,
    maxRecipientsPerDay: values.maxRecipientsPerDay!,
    planCode: saved.planCode || "custom",
    defaultQrMessageFormat:
      saved?.defaultQrMessageFormat === "product-preview"
        ? "product-preview"
        : "image-with-caption",
  };
}
