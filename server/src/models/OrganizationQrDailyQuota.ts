import mongoose, {
  Schema,
  type Document,
  type Model,
  type Types,
} from "mongoose";

export interface IOrganizationQrDailyQuota extends Document {
  organization: Types.ObjectId;
  dayKey: string;
  reservedCount: number;
  lastReservedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationQrDailyQuotaSchema =
  new Schema<IOrganizationQrDailyQuota>(
    {
      organization: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },

      dayKey: {
        type: String,
        required: true,
        match: /^\d{4}-\d{2}-\d{2}$/,
      },

      reservedCount: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
      },

      lastReservedAt: {
        type: Date,
        default: null,
      },
    },
    {
      timestamps: true,
      versionKey: false,
    },
  );

OrganizationQrDailyQuotaSchema.index(
  { organization: 1, dayKey: 1 },
  { unique: true },
);

const OrganizationQrDailyQuota:
  Model<IOrganizationQrDailyQuota> =
    (mongoose.models.OrganizationQrDailyQuota as
      Model<IOrganizationQrDailyQuota> | undefined) ??
    mongoose.model<IOrganizationQrDailyQuota>(
      "OrganizationQrDailyQuota",
      OrganizationQrDailyQuotaSchema,
    );

export default OrganizationQrDailyQuota;
