import mongoose, {
  Schema,
  type Document,
  type Model,
  type Types,
} from "mongoose";

export interface IQrCampaignDailyQuota extends Document {
  organization: Types.ObjectId;
  qrConnection: Types.ObjectId;
  dayKey: string;
  reservedCount: number;
  lastReservedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const QrCampaignDailyQuotaSchema =
  new Schema<IQrCampaignDailyQuota>(
    {
      organization: {
        type: Schema.Types.ObjectId,
        ref: "Organization",
        required: true,
        index: true,
      },
      qrConnection: {
        type: Schema.Types.ObjectId,
        ref: "WhatsAppQrConnection",
        required: true,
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

QrCampaignDailyQuotaSchema.index(
  { qrConnection: 1, dayKey: 1 },
  { unique: true },
);

const QrCampaignDailyQuota: Model<IQrCampaignDailyQuota> =
  (mongoose.models.QrCampaignDailyQuota as
    Model<IQrCampaignDailyQuota> | undefined) ??
  mongoose.model<IQrCampaignDailyQuota>(
    "QrCampaignDailyQuota",
    QrCampaignDailyQuotaSchema,
  );

export default QrCampaignDailyQuota;
