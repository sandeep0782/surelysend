import mongoose, { Schema } from "mongoose";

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
      immutable: true,
    },

    conversation: {
      type: Schema.Types.ObjectId,
      ref: "VoiceConversation",
      default: null,
    },

    campaign: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaign",
      default: null,
      immutable: true,
    },

    run: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaignRun",
      default: null,
      immutable: true,
    },

    runRecipient: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaignRunRecipient",
      default: null,
      immutable: true,
    },

    contact: {
      type: Schema.Types.ObjectId,
      ref: "Contact",
      default: null,
      immutable: true,
    },

    telephonyProvider: {
      type: String,
      enum: ["mock", "twilio", "exotel", "plivo", "other"],
      default: "mock",
      required: true,
      immutable: true,
    },

    aiProvider: {
      type: String,
      enum: ["gemini", "openai", "sarvam", "other"],
      default: "gemini",
    },

    providerCallId: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    providerRequestId: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    dispatchStatus: {
      type: String,
      enum: [
        "pending",
        "dispatching",
        "accepted",
        "uncertain",
        "rejected",
      ],
      default: "pending",
    },

    streamTokenHash: {
      type: String,
      default: "",
      select: false,
    },
    streamTokenExpiresAt: {
      type: Date,
      default: null,
    },
    streamConsumedAt: {
      type: Date,
      default: null,
    },
    liveTestLock: {
      type: String,
      enum: ["", "plivo-live-test"],
      default: "",
    },

    dispatchStartedAt: {
      type: Date,
      default: null,
    },

    idempotencyKey: {
      type: String,
      required: true,
      immutable: true,
      maxlength: 200,
    },

    direction: {
      type: String,
      enum: ["inbound", "outbound"],
      default: "outbound",
      immutable: true,
    },

    fromNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      default: "",
    },

    toNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      required: true,
    },

    status: {
      type: String,
      enum: [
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
      default: "queued",
    },

    simulated: {
      type: Boolean,
      default: true,
      immutable: true,
    },

    attemptNumber: {
      type: Number,
      min: 1,
      default: 1,
      validate: Number.isInteger,
    },

    maxDurationSeconds: {
      type: Number,
      min: 30,
      max: 300,
      default: 180,
    },

    durationSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },

    billableSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },

    billingStatus: {
      type: String,
      enum: ["pending", "syncing", "synced", "failed"],
      default: "pending",
    },

    billingAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    billingLastAttemptAt: {
      type: Date,
      default: null,
    },

    billingNextAttemptAt: {
      type: Date,
      default: null,
    },

    billingReconciledAt: {
      type: Date,
      default: null,
    },

    billingErrorCode: {
      type: String,
      default: "",
      maxlength: 100,
    },

    providerRate: {
      type: Schema.Types.Decimal128,
      default: null,
    },

    providerCost: {
      type: Schema.Types.Decimal128,
      default: null,
    },

    currency: {
      type: String,
      uppercase: true,
      match: /^[A-Z]{3}$/,
      default: "INR",
    },

    initiatedAt: {
      type: Date,
      default: null,
    },

    ringingAt: {
      type: Date,
      default: null,
    },

    answeredAt: {
      type: Date,
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },

    lastEventAt: {
      type: Date,
      default: null,
    },

    errorCode: {
      type: String,
      maxlength: 100,
      default: "",
    },

    errorMessage: {
      type: String,
      maxlength: 500,
      default: "",
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
  },
  { timestamps: true },
);

schema.index(
  { organization: 1, idempotencyKey: 1 },
  { unique: true },
);

schema.index(
  {
    organization: 1,
    telephonyProvider: 1,
    providerCallId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      providerCallId: { $gt: "" },
    },
  },
);

schema.index({
  organization: 1,
  createdAt: -1,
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
});

schema.index({
  organization: 1,
  status: 1,
  updatedAt: 1,
});

// Prevent duplicate calls for the same campaign
// recipient and attempt within an organization.
schema.index(
  {
    organization: 1,
    runRecipient: 1,
    attemptNumber: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      runRecipient: { $type: "objectId" },
    },
  },
);

schema.index({
  organization: 1,
  run: 1,
  runRecipient: 1,
  createdAt: -1,
});

schema.index(
  { telephonyProvider: 1, providerRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      providerRequestId: { $gt: "" },
    },
  },
);

// Allow only one locked live Plivo test across all organizations.
schema.index(
  { liveTestLock: 1 },
  {
    unique: true,
    partialFilterExpression: {
      liveTestLock: "plivo-live-test",
    },
    name: "unique_plivo_live_test_lock",
  },
);

schema.index({
  telephonyProvider: 1,
  simulated: 1,
  billingStatus: 1,
  billingNextAttemptAt: 1,
  endedAt: 1,
});

export default mongoose.models.VoiceCall ||
  mongoose.model("VoiceCall", schema);
