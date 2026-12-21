import mongoose, { Schema } from "mongoose";
import { QR_CAMPAIGN_SETTINGS_BOUNDS as B } from "../services/qrCampaignSettingsBounds.js";

const organizationQrSettingsSchema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
      index: true,
    },
    planCode: {
      type: String,
      default: "custom",
      trim: true,
    },
    defaultQrMessageFormat: {
      type: String,
      enum: ["image-with-caption", "product-preview"],
      default: "image-with-caption",
      required: true,
    },
    authorizedTestContact: {
      type: Schema.Types.ObjectId,
      ref: "Contact",
      default: null,
    },
    maxRecipientsPerCampaign: {
      type: Number,
      required: true,
      min: B.maxRecipientsPerCampaign.min,
      max: B.maxRecipientsPerCampaign.max,
    },
    sendIntervalSeconds: {
      type: Number,
      required: true,
      min: B.sendIntervalSeconds.min,
      max: B.sendIntervalSeconds.max,
    },
    maxRecipientsPerDay: {
      type: Number,
      required: true,
      min: B.maxRecipientsPerDay.min,
      max: B.maxRecipientsPerDay.max,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

export const OrganizationQrSettings =
  mongoose.models.OrganizationQrSettings ||
  mongoose.model("OrganizationQrSettings", organizationQrSettingsSchema);
