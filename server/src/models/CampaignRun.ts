import mongoose, { Schema, Document, Types, Model } from "mongoose";

export type CampaignRunStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface ICampaignRun extends Document {
  organization: Types.ObjectId;
  campaign: Types.ObjectId;
  runNumber: number;

  status: CampaignRunStatus;
  mode: "dry_run" | "live";

  totalRecipients: number;
  simulatedCount: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;

  startedAt?: Date | null;
  completedAt?: Date | null;
  lastError?: string;

  nextSendAt?: Date | null;
  lastSentAt?: Date | null;
  qrProcessingRecipient?: Types.ObjectId | null;
  qrProcessingStartedAt?: Date | null;
  dailySentCount: number;
  dailyCountDate?: string;

  triggeredBy: Types.ObjectId;

  createdAt: Date;
  updatedAt: Date;
}

const CampaignRunSchema = new Schema<ICampaignRun>(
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

    runNumber: {
      type: Number,
      required: true,
      min: 1,
    },

    mode: {
      type: String,
      enum: ["dry_run", "live"],
      default: "dry_run",
      required: true,
    },

    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed", "cancelled"],
      default: "queued",
      index: true,
    },

    totalRecipients: { type: Number, default: 0 },
    simulatedCount: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    deliveredCount: { type: Number, default: 0 },
    readCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },

    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    lastError: { type: String, default: "" },

    nextSendAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: null },
    qrProcessingRecipient: {
      type: Schema.Types.ObjectId,
      ref: "CampaignRunRecipient",
      default: null,
    },
    qrProcessingStartedAt: { type: Date, default: null },
    dailySentCount: { type: Number, default: 0, min: 0 },
    dailyCountDate: { type: String, default: "" },

    triggeredBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

CampaignRunSchema.index({
  status: 1,
  mode: 1,
  nextSendAt: 1,
});

CampaignRunSchema.index({ campaign: 1, runNumber: 1 }, { unique: true });

const CampaignRun: Model<ICampaignRun> =
  mongoose.models.CampaignRun ||
  mongoose.model<ICampaignRun>("CampaignRun", CampaignRunSchema);

export default CampaignRun;
