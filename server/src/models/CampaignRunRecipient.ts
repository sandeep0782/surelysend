import mongoose, { Schema, Document, Types, Model } from "mongoose";

export type RunRecipientStatus =
  | "pending"
  | "queued"
  | "sending"
  | "send_unknown"
  | "sent"
  | "delivered"
  | "read"
  | "failed"
  | "skipped"
  | "simulated";

export interface ICampaignRunRecipient extends Document {
  organization: Types.ObjectId;
  campaign: Types.ObjectId;
  campaignRun: Types.ObjectId;
  recipient: Types.ObjectId;

  phoneNumber: string;
  name: string;
  status: RunRecipientStatus;

  metaMessageId?: string;
  sentAt?: Date | null;
  deliveredAt?: Date | null;
  readAt?: Date | null;
  failureReason?: string;

  createdAt: Date;
  updatedAt: Date;
}

const CampaignRunRecipientSchema = new Schema<ICampaignRunRecipient>(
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

    campaignRun: {
      type: Schema.Types.ObjectId,
      ref: "CampaignRun",
      required: true,
      index: true,
    },

    recipient: {
      type: Schema.Types.ObjectId,
      ref: "CampaignRecipient",
      required: true,
    },

    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },

    name: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "pending",
        "queued",
        "sending",
        "send_unknown",
        "sent",
        "delivered",
        "read",
        "failed",
        "skipped",
        "simulated",
      ],
      default: "pending",
      index: true,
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

// Prevent duplicate recipients within the same run.
CampaignRunRecipientSchema.index(
  { campaignRun: 1, recipient: 1 },
  { unique: true },
);

// Fast delivery report queries.
CampaignRunRecipientSchema.index({
  campaignRun: 1,
  status: 1,
});

// Match incoming WhatsApp delivery webhooks.
CampaignRunRecipientSchema.index(
  { metaMessageId: 1 },
  {
    sparse: true,
  },
);

const CampaignRunRecipient: Model<ICampaignRunRecipient> =
  mongoose.models.CampaignRunRecipient ||
  mongoose.model<ICampaignRunRecipient>(
    "CampaignRunRecipient",
    CampaignRunRecipientSchema,
  );

export default CampaignRunRecipient;
