
import mongoose, {
  Schema,
  Document,
  Types,
  Model,
} from "mongoose";

export type CampaignRecipientStatus =
  | "pending"
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped";

export interface ICampaignRecipient extends Document {
  organization: Types.ObjectId;
  campaign: Types.ObjectId;

  phoneNumber: string;
  name?: string;

  // Evidence of permission to receive WhatsApp messages.
  optedIn: boolean;
  optInSource?: string;
  optedInAt?: Date | null;
  consentApprovedAt?: Date | null;

  status: CampaignRecipientStatus;

  whatsAppMessage?: Types.ObjectId | null;
  metaMessageId?: string;

  sentAt?: Date | null;
  deliveredAt?: Date | null;
  readAt?: Date | null;

  failureReason?: string;

  createdAt: Date;
  updatedAt: Date;
}

const CampaignRecipientSchema =
  new Schema<ICampaignRecipient>(
    {
      organization: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },

      campaign: {
        type: Schema.Types.ObjectId,
        ref: "Campaign",
        required: true,
        index: true,
      },

      phoneNumber: {
        type: String,
        required: true,
        trim: true,
        match: /^[1-9]\d{7,14}$/,
      },

      name: {
        type: String,
        trim: true,
        maxlength: 150,
        default: "",
      },

      optedIn: {
        type: Boolean,
        required: true,
        default: false,
      },

      optInSource: {
        type: String,
        trim: true,
        maxlength: 250,
        default: "",
      },

      optedInAt: {
        type: Date,
        default: null,
      },
      consentApprovedAt: {
        type: Date,
        default: null,
      },

      status: {
        type: String,
        enum: [
          "pending",
          "queued",
          "sent",
          "delivered",
          "read",
          "failed",
          "skipped",
        ],
        default: "pending",
        index: true,
      },

      whatsAppMessage: {
        type: Schema.Types.ObjectId,
        ref: "WhatsAppMessage",
        default: null,
      },

      metaMessageId: {
        type: String,
        trim: true,
      },

      sentAt: {
        type: Date,
        default: null,
      },

      deliveredAt: {
        type: Date,
        default: null,
      },

      readAt: {
        type: Date,
        default: null,
      },

      failureReason: {
        type: String,
        default: "",
      },
    },
    {
      timestamps: true,
      versionKey: false,
    },
  );

// Prevent duplicate phone numbers within one campaign.
CampaignRecipientSchema.index(
  {
    campaign: 1,
    phoneNumber: 1,
  },
  {
    unique: true,
  },
);

// Fast recipient listing and filtering.
CampaignRecipientSchema.index({
  campaign: 1,
  status: 1,
  createdAt: 1,
});

// Find recipients eligible for future sending.
CampaignRecipientSchema.index({
  campaign: 1,
  optedIn: 1,
  status: 1,
});

// Find recipients by organization.
CampaignRecipientSchema.index({
  organization: 1,
  createdAt: -1,
});

const CampaignRecipient: Model<ICampaignRecipient> =
  mongoose.models.CampaignRecipient ||
  mongoose.model<ICampaignRecipient>(
    "CampaignRecipient",
    CampaignRecipientSchema,
  );

export default CampaignRecipient;
