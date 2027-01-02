
import mongoose, {
  Schema,
  Document,
  Types,
  Model,
} from "mongoose";

export type WebhookEventType = "message" | "status" | "other";

export type WebhookProcessingStatus =
  | "pending"
  | "processing"
  | "processed"
  | "failed"
  | "unmatched"
  | "blocked";

export interface IWhatsAppWebhookEvent extends Document {
  organization?: Types.ObjectId;
  whatsAppAccount?: Types.ObjectId;

  wabaId: string;
  phoneNumberId?: string;

  eventType: WebhookEventType;
  eventId?: string;
  status?: string;
  messageType?: string;

  payload: Record<string, unknown>;

  processingStatus: WebhookProcessingStatus;
  processingAttempts: number;
  processingLockedAt?: Date | null;
  processed: boolean;
  processedAt?: Date;
  processingError?: string;

  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IWhatsAppWebhookEvent>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      index: true,
    },

    whatsAppAccount: {
      type: Schema.Types.ObjectId,
      ref: "WhatsAppAccount",
      index: true,
    },

    wabaId: {
      type: String,
      required: true,
      index: true,
    },

    phoneNumberId: {
      type: String,
      index: true,
    },

    eventType: {
      type: String,
      enum: ["message", "status", "other"],
      required: true,
    },

    eventId: String,
    status: String,
    messageType: String,

    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },

    processingStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "processed",
        "failed",
        "unmatched",
        "blocked",
      ],
      default: "pending",
      index: true,
    },

    processingAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    processingLockedAt: {
      type: Date,
      default: null,
    },

    processed: {
      type: Boolean,
      default: false,
      index: true,
    },

    processedAt: Date,

    processingError: String,
  },
  {
    timestamps: true,
  },
);

schema.index({
  whatsAppAccount: 1,
  createdAt: -1,
});

schema.index({
  eventType: 1,
  status: 1,
  createdAt: -1,
});

schema.index(
  {
    whatsAppAccount: 1,
    eventType: 1,
    eventId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      whatsAppAccount: { $type: "objectId" },
      eventId: { $type: "string" },
    },
  },
);

schema.index({
  processingStatus: 1,
  processingLockedAt: 1,
  createdAt: 1,
});

const WhatsAppWebhookEvent: Model<IWhatsAppWebhookEvent> =
  mongoose.models.WhatsAppWebhookEvent ||
  mongoose.model<IWhatsAppWebhookEvent>(
    "WhatsAppWebhookEvent",
    schema,
  );

export default WhatsAppWebhookEvent;
