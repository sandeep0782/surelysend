import mongoose, { Schema } from "mongoose";

const metaBusinessPortfolioSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    metaAppConnection: {
      type: Schema.Types.ObjectId,
      ref: "MetaAppConnection",
      default: null,
      index: true,
    },
    businessPortfolioId: {
      type: String,
      required: true,
      trim: true,
    },
    businessName: {
      type: String,
      default: "",
    },
    totalWabas: {
      type: Number,
      default: 0,
    },
    whatsappAccounts: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

metaBusinessPortfolioSchema.index(
  { organizationId: 1, businessPortfolioId: 1 },
  { unique: true },
);

export const MetaBusinessPortfolio =
  mongoose.models.MetaBusinessPortfolio ||
  mongoose.model("MetaBusinessPortfolio", metaBusinessPortfolioSchema);
