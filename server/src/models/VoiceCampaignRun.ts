import mongoose, { Schema } from "mongoose";

const schema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },

    campaign: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaign",
      required: true,
      immutable: true,
    },

    runNumber: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },

    mode: {
      type: String,
      enum: ["dry_run", "telephone_simulation", "telephone_live"],
      default: "dry_run",
      required: true,
    },

    status: {
      type: String,
      enum: [
        "queued",
        "running",
        "paused",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "queued",
    },

    totalRecipients: {
      type: Number,
      min: 0,
      default: 0,
    },

    eligibleCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    controlRequest: {
      type: String,
      enum: ["", "pause", "cancel"],
      default: "",
    },

    actualCallCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    completedCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    simulatedCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    skippedCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    failedCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    cancelledCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    pausedAt: {
      type: Date,
      default: null,
    },

    resumedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    pauseCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isInteger,
    },

    workerId: {
      type: String,
      default: "",
      maxlength: 200,
    },

    executionToken: {
      type: String,
      default: "",
      maxlength: 100,
    },

    heartbeatAt: {
      type: Date,
      default: null,
    },

    leaseExpiresAt: {
      type: Date,
      default: null,
    },

    nextExecutionAt: {
      type: Date,
      default: null,
    },

    deferredAt: {
      type: Date,
      default: null,
    },

    deferralReason: {
      type: String,
      enum: [
        "",
        "outside-calling-window",
        "daily-limit-reached",
        "retry-wait",
      ],
      default: "",
    },

    recoveryCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isInteger,
    },

    lastRecoveredAt: {
      type: Date,
      default: null,
    },

    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },

    lastError: {
      type: String,
      maxlength: 500,
      default: "",
    },

    triggeredBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

schema.index(
  { organization: 1, campaign: 1, runNumber: 1 },
  { unique: true },
);

schema.index({
  organization: 1,
  campaign: 1,
  createdAt: -1,
});

schema.index({
  mode: 1,
  status: 1,
  leaseExpiresAt: 1,
});

schema.index({
  mode: 1,
  status: 1,
  createdAt: 1,
});

schema.index({
  mode: 1,
  status: 1,
  nextExecutionAt: 1,
  createdAt: 1,
});

export default mongoose.models.VoiceCampaignRun ||
  mongoose.model("VoiceCampaignRun", schema);
