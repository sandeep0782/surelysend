import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
    index: true,
  },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  provider: {
    type: String,
    enum: ["custom", "shopify", "woocommerce"],
    default: "custom",
  },
  websiteUrl: { type: String, required: true, trim: true },
  apiBaseUrl: { type: String, required: true, trim: true },
  productEndpoint: { type: String, default: "/products" },
  authType: {
    type: String,
    enum: ["none", "bearer", "api_key", "basic"],
    default: "bearer",
  },
  apiKeyHeader: { type: String, default: "X-API-Key" },
  credentialsEncrypted: { type: String, default: "", select: false },
  fieldMapping: { type: Map, of: String, default: {} },
  currency: { type: String, default: "INR", uppercase: true },
  status: {
    type: String,
    enum: ["active", "inactive"],
    default: "inactive",
  },
  connectionStatus: {
    type: String,
    enum: ["unverified", "connected", "failed"],
    default: "unverified",
  },
  syncEnabled: { type: Boolean, default: false },
  syncIntervalMinutes: {
    type: Number, min: 15, max: 1440, default: 30,
  },
  syncStatus: {
    type: String,
    enum: ["idle", "running", "completed", "failed"],
    default: "idle",
  },
  lastSyncedAt: { type: Date, default: null },
  lastFullSyncAt: { type: Date, default: null },
  nextSyncAt: { type: Date, default: null },
  syncLeaseToken: { type: String, default: "", select: false },
  syncLeaseUntil: { type: Date, default: null },
  lastError: { type: String, default: "", maxlength: 1000 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

schema.index({ organization: 1, name: 1 }, { unique: true });
schema.index({ status: 1, syncEnabled: 1, nextSyncAt: 1 });

export const OrganizationIntegration =
  mongoose.models.OrganizationIntegration ||
  mongoose.model("OrganizationIntegration", schema);
