import mongoose, { Schema } from "mongoose";

export const VOICE_CAMPAIGN_STATUSES = [
  "draft",
  "scheduled",
  "running",
  "paused",
  "completed",
  "failed",
  "cancelled",
] as const;

const schema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },

    voiceAgent: {
      type: Schema.Types.ObjectId,
      ref: "VoiceAgent",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    status: {
      type: String,
      enum: [...VOICE_CAMPAIGN_STATUSES],
      default: "draft",
    },

    provider: {
      type: String,
      enum: ["gemini", "openai", "sarvam", "other"],
      default: "gemini",
    },

    executionMode: {
      type: String,
      enum: ["dry_run", "telephone_simulation", "telephone_live"],
      default: "dry_run",
      required: true,
    },

    scheduledAt: {
      type: Date,
      default: null,
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    callingWindowStart: {
      type: String,
      default: "10:00",
      match: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
    },

    callingWindowEnd: {
      type: String,
      default: "18:00",
      match: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
    },

    maxAttempts: {
      type: Number,
      min: 1,
      max: 3,
      default: 1,
      validate: Number.isInteger,
    },

    retryIntervalMinutes: {
      type: Number,
      min: 60,
      max: 10080,
      default: 1440,
    },

    maxCallDurationSeconds: {
      type: Number,
      min: 30,
      max: 300,
      default: 180,
    },

    dailyCallLimit: {
      type: Number,
      min: 1,
      max: 1000,
      default: 100,
      validate: Number.isInteger,
    },

    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

schema.index({ organization: 1, createdAt: -1 });
schema.index({ organization: 1, status: 1, createdAt: -1 });
schema.index({ status: 1, scheduledAt: 1 });

export default mongoose.models.VoiceCampaign ||
  mongoose.model("VoiceCampaign", schema);
