import mongoose, { Schema, type Model, type Types } from "mongoose";

export const VOICE_LANGUAGES = ["hi-en", "hi", "en", "gu"] as const;
export const VOICE_PURPOSES = [
  "cod-confirmation",
  "customer-support",
  "lead-qualification",
  "feedback",
  "custom",
] as const;

export interface IVoiceAgent {
  organization: Types.ObjectId;
  name: string;
  language: (typeof VOICE_LANGUAGES)[number];
  purpose: (typeof VOICE_PURPOSES)[number];
  openingMessage: string;
  instructions: string;
  isActive: boolean;
  createdBy: Types.ObjectId;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const schema = new Schema<IVoiceAgent>(
  {
    organization: { type: Schema.Types.ObjectId, ref: "Organization", required: true, immutable: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    language: { type: String, enum: [...VOICE_LANGUAGES], required: true },
    purpose: { type: String, enum: [...VOICE_PURPOSES], required: true },
    openingMessage: { type: String, required: true, trim: true, maxlength: 1000 },
    instructions: { type: String, required: true, trim: true, maxlength: 6000 },
    isActive: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

schema.index({ organization: 1, createdAt: -1, _id: -1 });

export const VoiceAgent =
  (mongoose.models.VoiceAgent as Model<IVoiceAgent> | undefined) ??
  mongoose.model<IVoiceAgent>("VoiceAgent", schema);
