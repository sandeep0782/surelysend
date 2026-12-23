import mongoose, { Schema } from "mongoose";

const metaAppConnectionSchema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
      index: true,
    },
    appName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    metaAppId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    appSecretEncrypted: {
      type: String,
      required: true,
      select: false,
    },
    appSecretIv: {
      type: String,
      required: true,
      select: false,
    },
    appSecretAuthTag: {
      type: String,
      required: true,
      select: false,
    },
    discoveryTokenEncrypted: {
      type: String,
      select: false,
    },
    discoveryTokenIv: {
      type: String,
      select: false,
    },
    discoveryTokenAuthTag: {
      type: String,
      select: false,
    },
    discoveryTokenUpdatedAt: {
      type: Date,
      default: null,
    },
    webhookVerifyTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    webhookKey: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: ["pending", "verified", "error"],
      default: "pending",
    },
    webhookVerifiedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        delete ret.appSecretEncrypted;
        delete ret.appSecretIv;
        delete ret.appSecretAuthTag;
        delete ret.discoveryTokenEncrypted;
        delete ret.discoveryTokenIv;
        delete ret.discoveryTokenAuthTag;
        delete ret.webhookVerifyTokenHash;
        return ret;
      },
    },
  },
);

export default mongoose.models.MetaAppConnection ||
  mongoose.model(
    "MetaAppConnection",
    metaAppConnectionSchema,
  );
