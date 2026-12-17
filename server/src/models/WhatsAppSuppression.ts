import mongoose, { Schema, Document, Types, Model } from "mongoose";

export interface IWhatsAppSuppression extends Document {
  organization: Types.ObjectId;
  phoneNumber: string;
  reason: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppSuppressionSchema = new Schema<IWhatsAppSuppression>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },

    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^[1-9]\d{7,14}$/,
    },

    reason: {
      type: String,
      required: true,
      trim: true,
      default: "opted_out",
      maxlength: 250,
    },

    source: {
      type: String,
      required: true,
      trim: true,
      default: "manual",
      maxlength: 100,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// One suppression record per phone number per organization.
WhatsAppSuppressionSchema.index(
  {
    organization: 1,
    phoneNumber: 1,
  },
  {
    unique: true,
  },
);

const WhatsAppSuppression: Model<IWhatsAppSuppression> =
  mongoose.models.WhatsAppSuppression ||
  mongoose.model<IWhatsAppSuppression>(
    "WhatsAppSuppression",
    WhatsAppSuppressionSchema,
  );

export default WhatsAppSuppression;
