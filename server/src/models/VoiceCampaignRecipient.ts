import mongoose, { Schema } from "mongoose";

const schema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },

    campaign: {
      type: Schema.Types.ObjectId,
      ref: "VoiceCampaign",
      required: true,
      immutable: true,
    },

    contact: {
      type: Schema.Types.ObjectId,
      ref: "Contact",
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^[1-9][0-9]{7,14}$/,
    },

    voiceConsentStatus: {
      type: String,
      enum: ["pending", "opted_in", "opted_out"],
      default: "pending",
    },

    voiceConsentSource: {
      type: String,
      maxlength: 250,
      default: "",
    },

    voiceConsentAt: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "eligible",
        "ineligible",
        "queued",
        "simulated",
        "cancelled",
        "skipped",
      ],
      default: "pending",
    },

    skipReason: {
      type: String,
      maxlength: 500,
      default: "",
    },

    addedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

schema.index(
  { organization: 1, campaign: 1, contact: 1 },
  { unique: true },
);

schema.index(
  { organization: 1, campaign: 1, phoneNumber: 1 },
  { unique: true },
);

schema.index({
  organization: 1,
  campaign: 1,
  status: 1,
});

export default mongoose.models.VoiceCampaignRecipient ||
  mongoose.model("VoiceCampaignRecipient", schema);
