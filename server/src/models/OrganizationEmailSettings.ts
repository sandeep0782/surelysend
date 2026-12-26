
import mongoose, { Schema } from "mongoose";

export const DEFAULT_ORGANIZATION_EMAIL_SETTINGS = {
  provider: "smtp",
  smtpHost: "",
  smtpPort: 587,
  smtpSecurity: "starttls",
  smtpUsername: "",
  replyTo: "",
  dailySendLimit: 100,
  hourlySendLimit: 20,
  sendIntervalSeconds: 5,
} as const;

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
    unique: true,
  },

  provider: {
    type: String,
    enum: ["smtp"],
    default: "smtp",
  },

  smtpHost: { type: String, default: "", maxlength: 253 },
  smtpPort: { type: Number, enum: [465, 587], default: 587 },

  smtpSecurity: {
    type: String,
    enum: ["tls", "starttls"],
    default: "starttls",
  },

  smtpUsername: { type: String, default: "", maxlength: 254 },

  smtpPasswordEncrypted: {
    type: String,
    default: "",
    select: false,
  },

  replyTo: { type: String, default: "", maxlength: 254 },

  dailySendLimit: {
    type: Number,
    min: 1,
    max: 10000,
    default: 100,
    validate: Number.isInteger,
  },

  hourlySendLimit: {
    type: Number,
    min: 1,
    max: 1000,
    default: 20,
    validate: Number.isInteger,
  },

  sendIntervalSeconds: {
    type: Number,
    min: 1,
    max: 3600,
    default: 5,
    validate: Number.isInteger,
  },

  liveSendingEnabled: { type: Boolean, default: false },

  mailLeaseToken: { type: String, default: "", select: false },
  mailLeaseUntil: { type: Date, default: null },
  nextEmailAt: { type: Date, default: null },

  connectionStatus: {
    type: String,
    enum: ["unverified", "verified", "failed"],
    default: "unverified",
  },

  lastVerifiedAt: { type: Date, default: null },
  lastVerificationAttemptAt: { type: Date, default: null },

  lastTestAttemptAt: { type: Date, default: null },

  lastTestStatus: {
    type: String,
    enum: ["pending", "processing", "accepted", "failed", "uncertain"],
    default: "pending",
  },

  lastTestMessageId: {
    type: String,
    maxlength: 250,
    default: "",
  },
  revision: { type: Number, default: 0, min: 0 },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
}, { timestamps: true });

export const OrganizationEmailSettings =
  mongoose.models.OrganizationEmailSettings ||
  mongoose.model("OrganizationEmailSettings", schema);
