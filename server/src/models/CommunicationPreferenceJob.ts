import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  channel: {
    type: String,
    enum: ["whatsapp", "email", "voice"],
    required: true,
  },

  address: {
    type: String,
    required: true,
    maxlength: 254,
  },

  messageId: {
    type: String,
    required: true,
    maxlength: 250,
  },

  reply: {
    type: String,
    required: true,
    maxlength: 10000,
  },

  status: {
    type: String,
    enum: [
      "pending",
      "processing",
      "completed",
      "failed",
      "review",
    ],
    default: "pending",
  },

  attempts: {
    type: Number,
    default: 0,
  },

  nextAttemptAt: {
    type: Date,
    default: Date.now,
  },

  lockedAt: {
    type: Date,
    default: null,
  },

  lockToken: {
    type: String,
    default: "",
  },

  lastError: {
    type: String,
    maxlength: 500,
    default: "",
  },

  completedAt: {
    type: Date,
    default: null,
  },

}, {
  timestamps: true,
  versionKey: false,
});

schema.index(
  {
    organization: 1,
    channel: 1,
    address: 1,
    messageId: 1,
  },
  { unique: true }
);

schema.index({
  status: 1,
  nextAttemptAt: 1,
});

schema.index({
  status: 1,
  lockedAt: 1,
});

export const CommunicationPreferenceJob =
  mongoose.models.CommunicationPreferenceJob ||
  mongoose.model("CommunicationPreferenceJob", schema);
