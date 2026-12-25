import mongoose, { Schema } from "mongoose";

const voiceMessageSchema = new Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    text: {
      type: String,
      required: true,
      maxlength: 10000,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const voiceConversationSchema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    voiceAgent: {
      type: Schema.Types.ObjectId,
      ref: "VoiceAgent",
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["gemini", "openai", "sarvam", "other"],
      default: "gemini",
    },
    model: {
      type: String,
      default: "",
    },
    channel: {
      type: String,
      enum: ["browser", "phone"],
      default: "browser",
    },
    direction: {
      type: String,
      enum: ["test", "inbound", "outbound"],
      default: "test",
    },
    contactName: {
      type: String,
      default: "",
    },
    phoneNumber: {
      type: String,
      default: "",
    },
    language: {
      type: String,
      enum: ["hi-en", "hi", "en", "gu"],
      default: "hi-en",
    },
    status: {
      type: String,
      enum: [
        "initiated",
        "in-progress",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "initiated",
      index: true,
    },
    outcome: {
      type: String,
      enum: [
        "pending",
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
    messages: {
      type: [voiceMessageSchema],
      default: [],
    },
    phoneTranscriptFinalizedAt: {
      type: Date,
      default: null,
    },

    summary: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    sentiment: {
      type: String,
      enum: [
        "positive",
        "neutral",
        "negative",
        "mixed",
        "unknown",
      ],
      default: "unknown",
    },

    followUpRequired: {
      type: Boolean,
      default: false,
    },

    followUpReason: {
      type: String,
      default: "",
      maxlength: 1000,
    },

    keyPoints: {
      type: [String],
      default: [],
    },

    analysisStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
        "skipped",
      ],
      default: "pending",
      index: true,
    },

    analysisError: {
      type: String,
      default: "",
      maxlength: 500,
    },

    analysisAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    analysisStartedAt: {
      type: Date,
      default: null,
    },

    analyzedAt: {
      type: Date,
      default: null,
    },

    analysisProvider: {
      type: String,
      default: "",
    },

    analysisModel: {
      type: String,
      default: "",
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    errorMessage: {
      type: String,
      default: "",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

voiceConversationSchema.index({
  organization: 1,
  createdAt: -1,
});

voiceConversationSchema.index({
  organization: 1,
  voiceAgent: 1,
  createdAt: -1,
});

export default mongoose.models.VoiceConversation ||
  mongoose.model("VoiceConversation", voiceConversationSchema);
