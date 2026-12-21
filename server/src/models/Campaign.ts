import mongoose, { Schema, Document, Types, Model } from "mongoose";

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export interface ICampaign extends Document {
  organization: Types.ObjectId;
  whatsAppAccount?: Types.ObjectId;
  senderType: "cloud-api" | "qr-session";
  whatsAppQrConnection?: Types.ObjectId | null;

  name: string;
  description?: string;

  templateName: string;
  messageText?: string;
  languageCode: string;
  templateVariables: string[];
  headerTextVariables?: string[];
  headerImageUrl?: string;
  productUrl?: string;

  status: CampaignStatus;

  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;

  scheduledAt?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;

  lastError?: string;

  createdBy: Types.ObjectId;
  updatedBy?: Types.ObjectId | null;

  createdAt: Date;
  updatedAt: Date;
}

const CampaignSchema = new Schema<ICampaign>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    senderType: {
      type: String,
      enum: ["cloud-api", "qr-session"],
      default: "cloud-api",
      required: true,
    },

    whatsAppAccount: {
      type: Schema.Types.ObjectId,
      ref: "WhatsAppAccount",
      required: function (this: ICampaign) {
        return this.senderType === "cloud-api";
      },
      index: true,
    },

    whatsAppQrConnection: {
      type: Schema.Types.ObjectId,
      ref: "WhatsAppQrConnection",
      default: null,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    templateName: {
      type: String,
      required: function (this: ICampaign) {
        return this.senderType === "cloud-api";
      },
      trim: true,
      lowercase: true,
      default: "",
    },

    messageText: {
      type: String,
      trim: true,
      maxlength: 4096,
      default: "",
    },

    languageCode: {
      type: String,
      required: true,
      default: "en_US",
      trim: true,
    },

    templateVariables: {
      type: [String],
      default: [],
    },
    headerTextVariables: {
      type: [String],
      default: [],
    },

    headerImageUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    productUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048,
    },

    status: {
      type: String,
      enum: [
        "draft",
        "scheduled",
        "running",
        "paused",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "draft",
      index: true,
    },

    totalRecipients: {
      type: Number,
      default: 0,
      min: 0,
    },

    sentCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    deliveredCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    readCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    failedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    scheduledAt: {
      type: Date,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      default: "",
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Campaign listing by organization
CampaignSchema.index({
  organization: 1,
  createdAt: -1,
});

// Campaign filtering by status
CampaignSchema.index({
  organization: 1,
  status: 1,
  createdAt: -1,
});

// Find campaigns ready for scheduling
CampaignSchema.index({
  status: 1,
  scheduledAt: 1,
});

const Campaign: Model<ICampaign> =
  mongoose.models.Campaign ||
  mongoose.model<ICampaign>("Campaign", CampaignSchema);

export default Campaign;
