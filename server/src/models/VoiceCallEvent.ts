import mongoose, { Schema } from "mongoose";

const schema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },

    call: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCall",
      required: true,
      immutable: true,
    },

    provider: {
      type: String,
      enum: ["mock", "twilio", "exotel", "plivo", "other"],
      required: true,
      immutable: true,
    },

    providerCallId: {
      type: String,
      required: true,
      maxlength: 250,
      immutable: true,
    },

    eventId: {
      type: String,
      required: true,
      maxlength: 250,
      immutable: true,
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
      required: true,
      immutable: true,
    },

    source: {
      type: String,
      enum: ["simulation", "polling", "webhook"],
      required: true,
      immutable: true,
    },

    simulated: {
      type: Boolean,
      required: true,
      immutable: true,
    },

    occurredAt: {
      type: Date,
      required: true,
      immutable: true,
    },

    receivedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    durationSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    processingStatus: {
      type: String,
      enum: ["pending", "processed", "ignored", "failed"],
      default: "pending",
    },

    processedAt: {
      type: Date,
      default: null,
    },

    processingAttempts: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isInteger,
    },

    processingError: {
      type: String,
      maxlength: 500,
      default: "",
    },

    errorCode: {
      type: String,
      maxlength: 100,
      default: "",
    },
  },
  { timestamps: true },
);

schema.index(
  {
    organization: 1,
    provider: 1,
    eventId: 1,
  },
  { unique: true },
);

schema.index({
  organization: 1,
  call: 1,
  occurredAt: 1,
});

schema.index({
  processingStatus: 1,
  receivedAt: 1,
});

export default mongoose.models.VoiceCallEvent ||
  mongoose.model("VoiceCallEvent", schema);
