import mongoose, { Schema } from "mongoose";

const options = {
  timestamps: true,
  versionKey: false,
} as const;

const ref = (model: string, required = true, immutable = false) => ({
  type: Schema.Types.ObjectId,
  ref: model,
  required,
  immutable,
  ...(required ? {} : { default: null }),
});

const emailField = () => ({
  type: String,
  required: true,
  trim: true,
  lowercase: true,
  maxlength: 254,
  match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
});

const subjectField = () => ({
  type: String,
  required: true,
  trim: true,
  maxlength: 250,
  match: /^[^\r\n]+$/,
});

const counter = () => ({
  type: Number,
  min: 0,
  default: 0,
});

// Verified organization-specific email sending accounts.
const senderSchema = new Schema({
  organization: ref("Organization", true, true),
  name: { type: String, required: true, maxlength: 150 },
  fromName: { type: String, maxlength: 150, default: "" },
  fromEmail: emailField(),
  provider: { type: String, required: true, default: "smtp" },
  verificationStatus: {
    type: String,
    enum: ["pending", "verified", "failed"],
    default: "pending",
  },
  enabled: { type: Boolean, default: false },
  verifiedSettingsRevision: { type: Number, default: null },
  verifiedAt: { type: Date, default: null },
  createdBy: ref("User"),
}, options);

senderSchema.index(
  { organization: 1, fromEmail: 1 },
  { unique: true }
);

// Standalone contacts without mandatory telephone numbers.
const audienceSchema = new Schema({
  organization: ref("Organization", true, true),
  email: emailField(),
  name: { type: String, maxlength: 150, default: "" },
  emailOptedIn: { type: Boolean, default: false },
  optedInAt: { type: Date, default: null },
  consentSource: { type: String, maxlength: 250, default: "" },
  isActive: { type: Boolean, default: true },
  createdBy: ref("User"),
}, options);

audienceSchema.index(
  { organization: 1, email: 1 },
  { unique: true }
);

// Reusable email templates.
const templateSchema = new Schema({
  templateType: {
    type: String,
    enum: ["custom", "dynamic"],
    default: "custom",
  },
  designBlocks: {
    type: [Schema.Types.Mixed],
    default: [],
  },
  organization: ref("Organization", true, true),
  name: { type: String, required: true, maxlength: 150 },
  subject: subjectField(),
  html: { type: String, required: true, maxlength: 250000 },
  text: { type: String, maxlength: 50000, default: "" },
  isActive: { type: Boolean, default: true },
  createdBy: ref("User"),
}, options);

templateSchema.index({ organization: 1, createdAt: -1 });

// Email campaign configuration.
const campaignSchema = new Schema({
  organization: ref("Organization", true, true),
  name: { type: String, required: true, maxlength: 150 },
  description: { type: String, maxlength: 1000, default: "" },
  sender: ref("EmailSender", false),
  template: ref("EmailTemplate", false),
  subject: subjectField(),
  html: { type: String, required: true, maxlength: 250000 },
  text: { type: String, maxlength: 50000, default: "" },
  executionMode: {
    type: String,
    enum: ["dry_run", "live"],
    default: "dry_run",
  },
  status: {
    type: String,
    enum: [
      "draft", "scheduled", "running", "paused",
      "completed", "failed", "cancelled"
    ],
    default: "draft",
  },
  scheduledAt: { type: Date, default: null },
  scheduledRequestId: {
    type: String,
    maxlength: 100,
    default: "",
  },
  scheduleError: {
    type: String,
    maxlength: 500,
    default: "",
  },
  timezone: { type: String, default: "Asia/Kolkata" },
  dailySendLimit: {
    type: Number,
    min: 1,
    max: 10000,
    default: 100,
    validate: Number.isInteger,
  },
  createdBy: ref("User"),
  updatedBy: ref("User", false),
}, options);

campaignSchema.index({ organization: 1, createdAt: -1 });
campaignSchema.index({ status: 1, scheduledAt: 1 });

// Current campaign membership.
const recipientSchema = new Schema({
  organization: ref("Organization", true, true),
  campaign: ref("EmailCampaign", true, true),
  contact: ref("Contact", false),
  audienceContact: ref("EmailAudienceContact", false),
  email: emailField(),
  name: { type: String, maxlength: 150, default: "" },
  addedBy: ref("User"),
}, options);

recipientSchema.index(
  { organization: 1, campaign: 1, email: 1 },
  { unique: true }
);

// Separate execution records preserve previous reports.
const runSchema = new Schema({
  organization: ref("Organization", true, true),
  campaign: ref("EmailCampaign", true, true),
  sender: ref("EmailSender", false, true),
  runNumber: { type: Number, required: true, min: 1 },
  settingsRevision: { type: Number, default: null },
  dailySendLimit: { type: Number, min: 1, max: 10000, default: 100 },
  uncertainCount: counter(),
  cancelledCount: counter(),
  lastError: { type: String, maxlength: 500, default: "" },
  requestId: {
    type: String,
    maxlength: 100,
    default: "",
    immutable: true,
  },
  mode: {
    type: String,
    enum: ["dry_run", "live"],
    required: true,
    immutable: true,
  },
  subject: subjectField(),
  html: { type: String, required: true, maxlength: 250000 },
  text: { type: String, maxlength: 50000, default: "" },
  status: {
    type: String,
    enum: [
      "queued", "running", "paused",
      "completed", "failed", "cancelled"
    ],
    default: "queued",
  },
  totalRecipients: counter(),
  simulatedCount: counter(),
  sentCount: counter(),
  deliveredCount: counter(),
  failedCount: counter(),
  bouncedCount: counter(),
  skippedCount: counter(),
  openedCount: counter(),
  clickedCount: counter(),
  nextExecutionAt: { type: Date, default: null },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  createdBy: ref("User"),
}, options);

runSchema.index(
  { organization: 1, campaign: 1, runNumber: 1 },
  { unique: true }
);

runSchema.index({ status: 1, nextExecutionAt: 1 });

runSchema.index(
  { organization: 1, campaign: 1, requestId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      requestId: { $gt: "" },
    },
  }
);

// Snapshot of each recipient for each execution.
const runRecipientSchema = new Schema({
  organization: ref("Organization", true, true),
  campaign: ref("EmailCampaign", true, true),
  run: ref("EmailCampaignRun", true, true),
  sender: ref("EmailSender", false, true),
  contact: ref("Contact", false, true),
  audienceContact: ref("EmailAudienceContact", false, true),
  email: { ...emailField(), immutable: true },
  name: { type: String, maxlength: 150, default: "" },
  status: {
    type: String,
    enum: [
      "pending", "processing", "simulated", "sent",
      "delivered", "failed", "bounced", "skipped",
      "cancelled", "uncertain"
    ],
    default: "pending",
  },
  idempotencyKey: {
    type: String,
    required: true,
    immutable: true,
    maxlength: 200,
  },
  providerMessageId: {
    type: String,
    maxlength: 250,
    default: "",
  },
  sendAttemptAt: { type: Date, default: null },
  claimToken: { type: String, default: "", maxlength: 100 },
  sentAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  openedAt: { type: Date, default: null },
  clickedAt: { type: Date, default: null },
  repliedAt: { type: Date, default: null },
  bounceReportedAt: { type: Date, default: null },
  errorMessage: { type: String, maxlength: 500, default: "" },
}, options);

runRecipientSchema.index(
  { organization: 1, run: 1, email: 1 },
  { unique: true }
);

runRecipientSchema.index(
  { organization: 1, idempotencyKey: 1 },
  { unique: true }
);

runRecipientSchema.index({ organization: 1, run: 1, status: 1 });
runRecipientSchema.index({ organization: 1, sendAttemptAt: 1 });
runRecipientSchema.index({ organization: 1, campaign: 1, sendAttemptAt: 1 });
runRecipientSchema.index({ status: 1, sendAttemptAt: 1 });

// Persistent suppression list prevents future unwanted sending.
const suppressionSchema = new Schema({
  organization: ref("Organization", true, true),
  email: emailField(),
  reason: {
    type: String,
    enum: ["unsubscribed", "hard-bounce", "complaint", "manual"],
    required: true,
  },
  suppressedAt: { type: Date, default: Date.now },
}, options);

suppressionSchema.index(
  { organization: 1, email: 1 },
  { unique: true }
);

export const EmailSender =
  mongoose.models.EmailSender ||
  mongoose.model("EmailSender", senderSchema);

export const EmailAudienceContact =
  mongoose.models.EmailAudienceContact ||
  mongoose.model("EmailAudienceContact", audienceSchema);

export const EmailTemplate =
  mongoose.models.EmailTemplate ||
  mongoose.model("EmailTemplate", templateSchema);

export const EmailCampaign =
  mongoose.models.EmailCampaign ||
  mongoose.model("EmailCampaign", campaignSchema);

export const EmailCampaignRecipient =
  mongoose.models.EmailCampaignRecipient ||
  mongoose.model("EmailCampaignRecipient", recipientSchema);

export const EmailCampaignRun =
  mongoose.models.EmailCampaignRun ||
  mongoose.model("EmailCampaignRun", runSchema);

export const EmailCampaignRunRecipient =
  mongoose.models.EmailCampaignRunRecipient ||
  mongoose.model("EmailCampaignRunRecipient", runRecipientSchema);

export const EmailSuppression =
  mongoose.models.EmailSuppression ||
  mongoose.model("EmailSuppression", suppressionSchema);
