import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IActivityLog extends Document {
  actor: Types.ObjectId;
  action: string;
  resourceType: string;
  resourceId: string;
  description: string;
  changes: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
    },
    resourceId: {
      type: String,
      default: "",
    },
    description: {
      type: String,
      required: true,
    },
    changes: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ resourceType: 1, createdAt: -1 });

export const ActivityLog =
  (mongoose.models.ActivityLog as mongoose.Model<IActivityLog> | undefined) ??
  mongoose.model<IActivityLog>("ActivityLog", activityLogSchema);
