import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },
  integration: {
    type: Schema.Types.ObjectId,
    ref: "OrganizationIntegration",
    required: true,
    immutable: true,
  },
  product: {
    type: Schema.Types.ObjectId,
    ref: "MarketingProduct",
    required: true,
    immutable: true,
  },
  externalVariantId: {
    type: String, required: true, immutable: true, trim: true,
  },
  sku: { type: String, default: "" },
  size: { type: String, default: "" },
  color: { type: String, default: "" },
  barcode: { type: String, default: "" },
  mrp: { type: Number, min: 0, default: null },
  sellingPrice: { type: Number, min: 0, default: null },
  inventory: { type: Number, min: 0, default: null },
  stockStatus: {
    type: String,
    enum: ["in_stock", "out_of_stock", "unknown"],
    default: "unknown",
  },
  images: { type: [String], default: [] },
  attributes: { type: Map, of: String, default: {} },
  status: {
    type: String,
    enum: ["active", "inactive", "archived"],
    default: "inactive",
  },
  lastSyncedAt: { type: Date, default: null },
  lastSeenSyncId: { type: String, default: "" },
}, { timestamps: true });

schema.index({
  organization: 1,
  integration: 1,
  product: 1,
  externalVariantId: 1,
}, { unique: true });

schema.index({ organization: 1, sku: 1 });
schema.index({ organization: 1, product: 1, status: 1 });

export const MarketingProductVariant =
  mongoose.models.MarketingProductVariant ||
  mongoose.model("MarketingProductVariant", schema);
