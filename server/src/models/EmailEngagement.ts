import mongoose, { Schema } from "mongoose";
const oid = Schema.Types.ObjectId;
const options = { timestamps: true };
const settings = new Schema({
  organization: { type: oid, required: true, unique: true },
  opens: { type: Boolean, default: false },
  clicks: { type: Boolean, default: false },
  mailboxEnabled: { type: Boolean, default: false },
  mailboxKey: { type: String, default: undefined },
  uidValidity: { type: String, default: "" },
  lastUid: { type: Number, default: 0 },
  lastPollAt: Date,
  pollError: { type: String, default: "" },
  leaseUntil: Date,
}, options);
settings.index({ mailboxKey: 1 }, { unique: true, sparse: true });
const link = new Schema({
  organization: { type: oid, required: true },
  recipient: { type: oid, required: true },
  url: { type: String, required: true, maxlength: 4096 },
  expiresAt: { type: Date, required: true },
});
link.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const message = new Schema({
  organization: { type: oid, required: true },
  recipient: { type: oid, required: true },
  mailbox: { type: String, required: true },
  messageId: { type: String, required: true },
  direction: { type: String, enum: ["incoming", "outgoing", "bounce"], required: true },
  subject: { type: String, maxlength: 250, default: "" },
  text: { type: String, maxlength: 20000, default: "" },
  address: { type: String, required: true },
  receivedAt: { type: Date, required: true },
  status: { type: String, enum: ["received", "reported", "processing", "accepted", "uncertain"], required: true },
  actor: oid,
}, options);
message.index({ organization: 1, mailbox: 1, messageId: 1 }, { unique: true });
message.index({ organization: 1, recipient: 1, receivedAt: -1 });
export const EmailEngagementSettings = mongoose.models.EmailEngagementSettings || mongoose.model("EmailEngagementSettings", settings);
export const EmailTrackedLink = mongoose.models.EmailTrackedLink || mongoose.model("EmailTrackedLink", link);
export const EmailConversationMessage = mongoose.models.EmailConversationMessage || mongoose.model("EmailConversationMessage", message);
