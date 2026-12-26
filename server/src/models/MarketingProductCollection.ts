import mongoose, { Schema } from "mongoose";

const rulesSchema = new Schema({
  integrationIds: [{
    type: Schema.Types.ObjectId,
    ref: "OrganizationIntegration",
  }],
  brands: { type: [String], default: [] },
  categories: { type: [String], default: [] },
  colors: { type: [String], default: [] },
  fabrics: { type: [String], default: [] },
  occasions: { type: [String], default: [] },
  seasons: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  minPrice: { type: Number, min: 0, default: null },
  maxPrice: { type: Number, min: 0, default: null },
  currency: { type: String, default: "INR", uppercase: true },
  minDiscount: {
    type: Number, min: 0, max: 100, default: null,
  },
  minInventory: { type: Number, min: 0, default: null },
  minSalesQuantity: { type: Number, min: 0, default: null },
  newArrivalDays: {
    type: Number, min: 1, max: 3650, default: null,
  },
  featuredOnly: { type: Boolean, default: false },
  eligibleOnly: { type: Boolean, default: true },
  stockStatus: {
    type: String,
    enum: ["any", "in_stock", "out_of_stock", "unknown"],
    default: "any",
  },
}, { _id: false });

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  description: {
    type: String,
    default: "",
    maxlength: 2000,
  },
  collectionType: {
    type: String,
    enum: ["manual", "dynamic"],
    required: true,
    default: "manual",
  },
  productIds: [{
    type: Schema.Types.ObjectId,
    ref: "MarketingProduct",
  }],
  rules: {
    type: rulesSchema,
    default: () => ({}),
  },
  sortBy: {
    type: String,
    enum: [
      "newest",
      "oldest",
      "price_low",
      "price_high",
      "discount_high",
      "bestselling",
      "inventory_high",
      "manual",
    ],
    default: "newest",
  },
  productLimit: {
    type: Number,
    min: 1,
    max: 5000,
    default: 100,
  },
  coverImage: {
    type: String,
    default: "",
    maxlength: 2000,
  },
  status: {
    type: String,
    enum: ["active", "inactive", "archived"],
    default: "active",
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
}, { timestamps: true });

schema.index(
  { organization: 1, name: 1 },
  { unique: true }
);

schema.index({
  organization: 1,
  status: 1,
  collectionType: 1,
});

export const MarketingProductCollection =
  mongoose.models.MarketingProductCollection ||
  mongoose.model("MarketingProductCollection", schema);
