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
  syncId: { type: String, required: true, immutable: true },
  syncType: {
    type: String,
    enum: ["full", "incremental"],
    default: "full",
  },
  triggeredBy: {
    type: String,
    enum: ["manual", "scheduled", "webhook"],
    default: "manual",
  },
  status: {
    type: String,
    enum: ["queued", "running", "completed", "partial", "failed"],
    default: "queued",
  },
  totalFetched: { type: Number, min: 0, default: 0 },
  createdCount: { type: Number, min: 0, default: 0 },
  updatedCount: { type: Number, min: 0, default: 0 },
  skippedCount: { type: Number, min: 0, default: 0 },
  failedCount: { type: Number, min: 0, default: 0 },
  archivedCount: { type: Number, min: 0, default: 0 },
  errorMessage: { type: String, default: "", maxlength: 1000 },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  requestedBy: { type: Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

schema.index(
  { organization: 1, integration: 1, syncId: 1 },
  { unique: true }
);

schema.index({
  organization: 1, integration: 1, createdAt: -1,
});

export const IntegrationSyncLog =
  mongoose.models.IntegrationSyncLog ||
  mongoose.model("IntegrationSyncLog", schema);
