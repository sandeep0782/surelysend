import mongoose, { Schema } from "mongoose";

const strategySchema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },

  description: {
    type: String,
    maxlength: 2000,
    default: "",
  },

  strategyType: {
    type: String,
    enum: [
      "new_arrivals",
      "bestsellers",
      "promotional",
      "clearance",
      "festive",
      "featured",
      "custom",
    ],
    default: "custom",
  },

  collection: {
    type: Schema.Types.ObjectId,
    ref: "MarketingProductCollection",
    required: true,
  },

  template: {
    type: Schema.Types.ObjectId,
    ref: "EmailTemplate",
    required: true,
  },

  sender: {
    type: Schema.Types.ObjectId,
    ref: "EmailSender",
    required: true,
  },

  audienceType: {
    type: String,
    enum: ["selected", "all_consented"],
    default: "selected",
  },

  contactIds: [{
    type: Schema.Types.ObjectId,
    ref: "EmailAudienceContact",
  }],

  frequency: {
    type: String,
    enum: ["once", "daily", "weekly", "monthly"],
    default: "once",
  },

  timezone: {
    type: String,
    default: "Asia/Kolkata",
  },

  sendTime: {
    type: String,
    default: "10:00",
    match: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  },

  weekdays: [{
    type: Number,
    min: 0,
    max: 6,
    validate: Number.isInteger,
  }],

  dayOfMonth: {
    type: Number,
    min: 1,
    max: 31,
    default: 1,
    validate: Number.isInteger,
  },

  startAt: {
    type: Date,
    default: null,
  },

  endAt: {
    type: Date,
    default: null,
  },

  executionMode: {
    type: String,
    enum: ["dry_run", "live"],
    default: "dry_run",
  },

  triggerMode: {
    type: String,
    enum: ["manual", "automatic"],
    default: "manual",
  },

  status: {
    type: String,
    enum: ["draft", "active", "paused", "archived"],
    default: "draft",
  },

  dailySendLimit: {
    type: Number,
    min: 1,
    max: 10000,
    default: 100,
    validate: Number.isInteger,
  },

  nextExecutionAt: {
    type: Date,
    default: null,
  },

  lastExecutionAt: {
    type: Date,
    default: null,
  },

  lastCampaign: {
    type: Schema.Types.ObjectId,
    ref: "EmailCampaign",
    default: null,
  },

  lastError: {
    type: String,
    maxlength: 1000,
    default: "",
  },

  executionCount: {
    type: Number,
    min: 0,
    default: 0,
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

}, { timestamps: true });

strategySchema.index(
  { organization: 1, name: 1 },
  { unique: true }
);

strategySchema.index({
  organization: 1,
  status: 1,
  createdAt: -1,
});

strategySchema.index({
  status: 1,
  triggerMode: 1,
  nextExecutionAt: 1,
});

export const EmailMarketingStrategy = mongoose.model(
  "EmailMarketingStrategy",
  strategySchema
);

const executionSchema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  strategy: {
    type: Schema.Types.ObjectId,
    ref: "EmailMarketingStrategy",
    required: true,
    immutable: true,
  },

  executionKey: {
    type: String,
    required: true,
    immutable: true,
    maxlength: 150,
  },

  scheduledFor: {
    type: Date,
    required: true,
  },

  triggeredBy: {
    type: String,
    enum: ["manual", "automatic"],
    required: true,
  },

  campaign: {
    type: Schema.Types.ObjectId,
    ref: "EmailCampaign",
    default: null,
  },

  status: {
    type: String,
    enum: [
      "pending",
      "processing",
      "queued",
      "failed",
      "skipped",
    ],
    default: "pending",
  },

  executionMode: {
    type: String,
    enum: ["dry_run", "live"],
    required: true,
  },

  recipientCount: {
    type: Number,
    min: 0,
    default: 0,
  },

  leaseToken: {
    type: String,
    default: "",
    select: false,
  },

  leaseUntil: {
    type: Date,
    default: null,
  },

  errorMessage: {
    type: String,
    maxlength: 1000,
    default: "",
  },

  startedAt: {
    type: Date,
    default: null,
  },

  completedAt: {
    type: Date,
    default: null,
  },

}, { timestamps: true });

executionSchema.index(
  {
    organization: 1,
    strategy: 1,
    executionKey: 1,
  },
  { unique: true }
);

executionSchema.index({
  organization: 1,
  strategy: 1,
  createdAt: -1,
});

executionSchema.index({
  status: 1,
  leaseUntil: 1,
});

export const EmailMarketingStrategyExecution = mongoose.model(
  "EmailMarketingStrategyExecution",
  executionSchema
);
