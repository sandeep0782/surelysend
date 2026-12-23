import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type WhatsAppAccountStatus =
  | "pending"
  | "connected"
  | "disconnected"
  | "error";

export type WhatsAppAccountProvider = "meta-cloud-api";

export interface IWhatsAppAccount extends Document {
  organization: Types.ObjectId;
  metaAppConnection?: Types.ObjectId | null;
  metaBusinessPortfolio?: Types.ObjectId;

  name: string;
  provider: WhatsAppAccountProvider;

  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;

  verifiedName?: string;
  qualityRating?: string;

  status: WhatsAppAccountStatus;

  accessTokenEncrypted?: string;
  accessTokenIv?: string;
  accessTokenAuthTag?: string;

  tokenExpiresAt?: Date | null;

  webhookSubscribed: boolean;
  webhookVerifiedAt?: Date | null;

  lastConnectedAt?: Date | null;
  lastError?: string;

  isActive: boolean;

  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;

  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppAccountSchema = new Schema<IWhatsAppAccount>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    metaAppConnection: {
      type: Schema.Types.ObjectId,
      ref: "MetaAppConnection",
      default: null,
    },

    metaBusinessPortfolio: {
      type: Schema.Types.ObjectId,
      ref: "MetaBusinessPortfolio",
      default: null,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    provider: {
      type: String,
      enum: ["meta-cloud-api"],
      default: "meta-cloud-api",
      required: true,
    },

    wabaId: {
      type: String,
      required: true,
      trim: true,
    },

    phoneNumberId: {
      type: String,
      required: true,
      trim: true,
    },

    displayPhoneNumber: {
      type: String,
      required: true,
      trim: true,
    },

    verifiedName: {
      type: String,
      trim: true,
      default: "",
    },

    qualityRating: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "connected", "disconnected", "error"],
      default: "pending",
      index: true,
    },

    accessTokenEncrypted: {
      type: String,
      select: false,
    },

    accessTokenIv: {
      type: String,
      select: false,
    },

    accessTokenAuthTag: {
      type: String,
      select: false,
    },

    tokenExpiresAt: {
      type: Date,
      default: null,
    },

    webhookSubscribed: {
      type: Boolean,
      default: false,
    },

    webhookVerifiedAt: {
      type: Date,
      default: null,
    },

    lastConnectedAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: "__v",
    optimisticConcurrency: true,
  },
);

// A Meta phone number should not be registered twice.
WhatsAppAccountSchema.index({ phoneNumberId: 1 }, { unique: true });

// Fast lookup of accounts belonging to an organization.
WhatsAppAccountSchema.index({
  organization: 1,
  createdAt: -1,
});

// Organization-specific Meta App lookup.
WhatsAppAccountSchema.index({
  organization: 1,
  metaAppConnection: 1,
});

// App-specific webhook account lookup.
WhatsAppAccountSchema.index({
  metaAppConnection: 1,
  wabaId: 1,
  phoneNumberId: 1,
});

// Fast lookup by WABA.
WhatsAppAccountSchema.index({
  wabaId: 1,
});

const WhatsAppAccount: Model<IWhatsAppAccount> =
  mongoose.models.WhatsAppAccount ||
  mongoose.model<IWhatsAppAccount>("WhatsAppAccount", WhatsAppAccountSchema);

export default WhatsAppAccount;
