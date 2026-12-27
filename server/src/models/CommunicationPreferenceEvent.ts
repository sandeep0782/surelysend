import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },
  eventKey: {
    type: String,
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
    maxlength: 250,
    default: "",
  },
  requestedScope: {
    type: String,
    enum: ["current", "all", "whatsapp", "email", "voice"],
    required: true,
  },
  status: {
    type: String,
    enum: ["applied", "review"],
    required: true,
  },
  reason: {
    type: String,
    required: true,
    maxlength: 250,
  },
  appliedChannels: [{
    type: String,
    enum: ["whatsapp", "email", "voice"],
  }],
  unresolvedChannels: [{
    type: String,
    enum: ["whatsapp", "email", "voice"],
  }],
}, {
  timestamps: true,
  versionKey: false,
});

schema.index(
  { organization: 1, eventKey: 1 },
  { unique: true }
);

schema.index({
  organization: 1,
  status: 1,
  createdAt: -1,
});

export const CommunicationPreferenceEvent =
  mongoose.models.CommunicationPreferenceEvent ||
  mongoose.model("CommunicationPreferenceEvent", schema);
