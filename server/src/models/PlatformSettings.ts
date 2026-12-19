import mongoose, { Schema } from "mongoose";

import { QR_CAMPAIGN_SETTINGS_BOUNDS as B } from "../services/qrCampaignSettingsBounds.js";

export interface QrCampaignSettingsData {
  maxRecipientsPerCampaign: number;
  sendIntervalSeconds: number;
  maxRecipientsPerDay: number;
}

export const DEFAULT_QR_CAMPAIGN_SETTINGS: QrCampaignSettingsData = {
  maxRecipientsPerCampaign: 2,
  sendIntervalSeconds: 30,
  maxRecipientsPerDay: 100,
};

export interface PlatformSettingsData {
  platformName: string;
  timezone: string;
  language: string;
  dateFormat: string;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsData = {
  platformName: "SurelySend",
  timezone: "Asia/Kolkata",
  language: "English",
  dateFormat: "DD/MM/YYYY",
};

const platformSettingsSchema = new Schema(
  {
    _id: { type: String, default: "global" },
    platformName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: DEFAULT_PLATFORM_SETTINGS.platformName,
    },
    timezone: {
      type: String,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.timezone,
    },
    language: {
      type: String,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.language,
    },
    qrCampaignSettings: {
      maxRecipientsPerCampaign: {
        type: Number, default: 2, min: B.maxRecipientsPerCampaign.min, max: B.maxRecipientsPerCampaign.max,
      },
      sendIntervalSeconds: {
        type: Number, default: 30, min: 30, max: 3600,
      },
      maxRecipientsPerDay: {
        type: Number, default: 100, min: 1, max: 100,
      },
    },
    dateFormat: {
      type: String,
      required: true,
      default: DEFAULT_PLATFORM_SETTINGS.dateFormat,
    },
  },
  { timestamps: true, versionKey: false },
);

export const PlatformSettings =
  mongoose.models.PlatformSettings ||
  mongoose.model("PlatformSettings", platformSettingsSchema);
