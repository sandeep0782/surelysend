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
  externalProductId: {
    type: String, required: true, immutable: true, trim: true,
  },
  sku: { type: String, default: "", trim: true },
  title: { type: String, required: true, trim: true },
  slug: { type: String, default: "" },
  description: { type: String, default: "" },
  brand: { type: String, default: "" },
  category: { type: String, default: "" },
  subcategory: { type: String, default: "" },
  collections: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  gender: { type: String, default: "" },
  currency: { type: String, default: "INR", uppercase: true },
  mrp: { type: Number, min: 0, default: null },
  sellingPrice: { type: Number, min: 0, required: true },
  discountPercentage: {
    type: Number, min: 0, max: 100, default: 0,
  },
  inventory: { type: Number, min: 0, default: null },
  stockStatus: {
    type: String,
    enum: ["in_stock", "out_of_stock", "unknown"],
    default: "unknown",
  },
  images: { type: [String], default: [] },
  primaryImage: { type: String, default: "" },
  videos: { type: [String], default: [] },
  productUrl: { type: String, default: "" },
  salesQuantity: { type: Number, min: 0, default: null },
  color: { type: String, default: "" },
  fabric: { type: String, default: "" },
  occasion: { type: String, default: "" },
  season: { type: String, default: "" },
  styleId: { type: String, default: "" },
  groupId: { type: String, default: "" },
  isFeatured: { type: Boolean, default: false },
  reservedInventory: { type: Number, min: 0, default: null },
  availableInventory: { type: Number, min: 0, default: null },
  rating: { type: Number, min: 0, default: null },
  reviewCount: { type: Number, min: 0, default: null },
  marketingEligible: { type: Boolean, default: false },
  attributes: { type: Map, of: String, default: {} },
  status: {
    type: String,
    enum: ["active", "inactive", "archived"],
    default: "inactive",
  },
  sourceCreatedAt: { type: Date, default: null },
  sourceUpdatedAt: { type: Date, default: null },
  lastSyncedAt: { type: Date, default: null },
  lastSeenSyncId: { type: String, default: "" },
}, { timestamps: true });

schema.index(
  { organization: 1, integration: 1, externalProductId: 1 },
  { unique: true }
);

schema.index({
  organization: 1, status: 1, category: 1, sourceCreatedAt: -1,
});

schema.index({
  organization: 1, status: 1, discountPercentage: -1,
});

schema.index({
  organization: 1, status: 1, salesQuantity: -1,
});

schema.index({ organization: 1, sku: 1 });
schema.index({ organization: 1, brand: 1 });
schema.index({ organization: 1, marketingEligible: 1, category: 1 });
schema.index({ organization: 1, color: 1 });
schema.index({ organization: 1, occasion: 1 });
schema.index({ organization: 1, groupId: 1 });

export const MarketingProduct =
  mongoose.models.MarketingProduct ||
  mongoose.model("MarketingProduct", schema);
