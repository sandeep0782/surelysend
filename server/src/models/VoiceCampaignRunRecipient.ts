import mongoose, { Schema } from "mongoose";

export const VOICE_RUN_RECIPIENT_STATUSES = [
  "pending",
  "processing",
  "simulated",
  "completed",
  "skipped",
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

    campaign: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaign",
      required: true,
      immutable: true,
    },

    run: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaignRun",
      required: true,
      immutable: true,
    },

    recipient: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaignRecipient",
      required: true,
      immutable: true,
    },

    contact: {
      type: Schema.Types.ObjectId,
      ref: "Contact",
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^[1-9][0-9]{7,14}$/,
    },

    mode: {
      type: String,
      enum: ["dry_run", "telephone_simulation", "telephone_live"],
      default: "dry_run",
      required: true,
    },

    provider: {
      type: String,
      enum: ["gemini", "openai", "sarvam", "other"],
      default: "gemini",
    },

    status: {
      type: String,
      enum: [...VOICE_RUN_RECIPIENT_STATUSES],
      default: "pending",
    },

    outcome: {
      type: String,
      enum: [
        "pending",
        "not-tested",
        "confirmed",
        "declined",
        "callback-requested",
        "resolved",
        "unresolved",
        "no-answer",
        "other",
      ],
      default: "pending",
    },

    attempts: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isInteger,
    },

    nextAttemptAt: {
      type: Date,
      default: null,
    },

    lastAttemptAt: {
      type: Date,
      default: null,
    },

    lastCallStatus: {
      type: String,
      enum: [
        "",
        "queued",
        "initiated",
        "ringing",
        "in-progress",
        "completed",
        "busy",
        "no-answer",
        "failed",
        "cancelled",
      ],
      default: "",
    },

    retryCount: {
      type: Number,
      min: 0,
      max: 2,
      default: 0,
      validate: Number.isInteger,
    },

    durationSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },

    conversation: {
      type: Schema.Types.ObjectId,
      ref: "VoiceConversation",
      default: null,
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

    processingLeaseExpiresAt: {
      type: Date,
      default: null,
    },

    recoveryCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isInteger,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    skipReason: {
      type: String,
      maxlength: 500,
      default: "",
    },

    errorMessage: {
      type: String,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

schema.index(
  {
    organization: 1,
    run: 1,
    recipient: 1,
  },
  {
    unique: true,
  },
);

schema.index(
  {
    organization: 1,
    run: 1,
    phoneNumber: 1,
  },
  {
    unique: true,
  },
);

schema.index({
  organization: 1,
  run: 1,
  status: 1,
  createdAt: 1,
});

schema.index({
  organization: 1,
  campaign: 1,
  createdAt: -1,
});

schema.index({
  organization: 1,
  run: 1,
  status: 1,
  processingLeaseExpiresAt: 1,
});

schema.index({
  organization: 1,
  run: 1,
  mode: 1,
  status: 1,
  nextAttemptAt: 1,
  createdAt: 1,
});

export default mongoose.models.VoiceCampaignRunRecipient ||
  mongoose.model("VoiceCampaignRunRecipient", schema);
