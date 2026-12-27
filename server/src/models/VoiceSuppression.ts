import mongoose, { Schema } from "mongoose";

const schema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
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
    maxlength: 250,
    default: "opted_out",
  },
  source: {
    type: String,
    required: true,
    maxlength: 100,
    default: "manual",
  },
}, {
  timestamps: true,
  versionKey: false,
});

schema.index(
  { organization: 1, phoneNumber: 1 },
  { unique: true }
);

export const VoiceSuppression =
  mongoose.models.VoiceSuppression ||
  mongoose.model("VoiceSuppression", schema);
