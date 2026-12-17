import mongoose, { Schema, Document, Types, Model } from "mongoose";

export type WhatsAppDeliveryStatus =
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export type WhatsAppMessageDirection = "incoming" | "outgoing";

export type WhatsAppMessageType =
  | "text"
  | "template"
  | "image"
  | "video"
  | "audio"
  | "document"
  | "interactive"
  | "location"
  | "contacts"
  | "unknown";

export interface IWhatsAppMessage extends Document {
  organization: Types.ObjectId;
  whatsAppAccount: Types.ObjectId;

  recipient: string;
  sender?: string;
  contactWaId?: string;

  metaMessageId?: string;

  direction: WhatsAppMessageDirection;
  messageType: WhatsAppMessageType;
  textBody?: string;

  templateName?: string;
  templateLanguage?: string;

  status: WhatsAppDeliveryStatus;
  statusUpdatedAt?: Date;

  receivedAt?: Date;
  agentReadAt?: Date;

  mediaId?: string;
  mediaMimeType?: string;
  mediaFilename?: string;

  failureReason?: string;
  metaErrorCode?: number;
  metaErrorSubcode?: number;

  campaign?: Types.ObjectId | null;
  campaignRun?: Types.ObjectId | null;
  campaignRunRecipient?: Types.ObjectId | null;

  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppMessageSchema = new Schema<IWhatsAppMessage>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    whatsAppAccount: {
      type: Schema.Types.ObjectId,
      ref: "WhatsAppAccount",
      required: true,
      index: true,
    },

    recipient: {
      type: String,
      required: true,
      trim: true,
    },

    sender: {
      type: String,
      trim: true,
    },

    contactWaId: {
      type: String,
      trim: true,
    },

    metaMessageId: {
      type: String,
      trim: true,
    },

    direction: {
      type: String,
      enum: ["incoming", "outgoing"],
      default: "outgoing",
      required: true,
    },

    messageType: {
      type: String,
      enum: [
        "text",
        "template",
        "image",
        "video",
        "audio",
        "document",
        "interactive",
        "location",
        "contacts",
        "unknown",
      ],
      default: "template",
      required: true,
    },

    textBody: {
      type: String,
      trim: true,
    },

    templateName: {
      type: String,
      trim: true,
      required: function (this: IWhatsAppMessage) {
        return this.direction === "outgoing" && this.messageType === "template";
      },
    },

    templateLanguage: {
      type: String,
      trim: true,
      default: "en_US",
      required: function (this: IWhatsAppMessage) {
        return this.direction === "outgoing" && this.messageType === "template";
      },
    },

    status: {
      type: String,
      enum: ["queued", "sending", "sent", "delivered", "read", "failed"],
      default: "queued",
      index: true,
    },

    statusUpdatedAt: {
      type: Date,
    },

    receivedAt: {
      type: Date,
    },

    agentReadAt: {
      type: Date,
    },

    mediaId: {
      type: String,
    },

    mediaMimeType: {
      type: String,
    },

    mediaFilename: {
      type: String,
    },

    failureReason: {
      type: String,
    },

    metaErrorCode: {
      type: Number,
    },

    metaErrorSubcode: {
      type: Number,
    },

    campaign: {
      type: Schema.Types.ObjectId,
      ref: "Campaign",
      default: null,
    },

    campaignRun: {
      type: Schema.Types.ObjectId,
      ref: "CampaignRun",
      default: null,
    },

    campaignRunRecipient: {
      type: Schema.Types.ObjectId,
      ref: "CampaignRunRecipient",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Preserve existing campaign recipient uniqueness.
WhatsAppMessageSchema.index(
  { campaignRunRecipient: 1 },
  {
    unique: true,
    partialFilterExpression: {
      campaignRunRecipient: { $type: "objectId" },
    },
  },
);

// Preserve existing campaign status lookup.
WhatsAppMessageSchema.index({
  campaignRun: 1,
  status: 1,
});

// Preserve Meta message deduplication.
WhatsAppMessageSchema.index(
  { whatsAppAccount: 1, metaMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      metaMessageId: { $type: "string" },
    },
  },
);

// Preserve existing organization status lookup.
WhatsAppMessageSchema.index({
  organization: 1,
  status: 1,
  createdAt: -1,
});

// New index for conversation history.
WhatsAppMessageSchema.index({
  organization: 1,
  whatsAppAccount: 1,
  recipient: 1,
  createdAt: -1,
});

// New index for unread incoming messages.
WhatsAppMessageSchema.index({
  organization: 1,
  whatsAppAccount: 1,
  direction: 1,
  agentReadAt: 1,
});

const WhatsAppMessage: Model<IWhatsAppMessage> =
  mongoose.models.WhatsAppMessage ||
  mongoose.model<IWhatsAppMessage>("WhatsAppMessage", WhatsAppMessageSchema);

export default WhatsAppMessage;
