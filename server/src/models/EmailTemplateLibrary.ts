import mongoose, { Schema } from "mongoose";

const emailTemplateLibrarySchema = new Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    trim: true,
    maxlength: 100,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },
  category: {
    type: String,
    enum: ["Products", "Promotions", "Brand", "Seasonal"],
    required: true,
  },
  subject: {
    type: String,
    required: true,
    maxlength: 250,
    match: /^[^\r\n]+$/,
  },
  description: {
    type: String,
    maxlength: 2000,
    default: "",
  },
  templateType: {
    type: String,
    enum: ["custom", "dynamic"],
    required: true,
  },
  layout: {
    type: String,
    default: "minimal",
    maxlength: 50,
  },
  accentColor: {
    type: String,
    default: "#008B69",
    match: /^#[a-fA-F0-9]{6}$/,
  },
  designBlocks: {
    type: [Schema.Types.Mixed],
    required: true,
    validate: {
      validator: (blocks: unknown[]) =>
        blocks.length > 0 && blocks.length <= 50,
      message: "A template must contain 1 to 50 blocks.",
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  isSystemTemplate: {
    type: Boolean,
    default: false,
    immutable: true,
  },
}, {
  timestamps: true,
  versionKey: false,
});

emailTemplateLibrarySchema.index({
  isActive: 1,
  category: 1,
  templateType: 1,
  name: 1,
});

export const EmailTemplateLibrary =
  mongoose.models.EmailTemplateLibrary ||
  mongoose.model(
    "EmailTemplateLibrary",
    emailTemplateLibrarySchema
  );
