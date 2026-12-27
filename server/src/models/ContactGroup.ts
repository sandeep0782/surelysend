import mongoose, { Schema } from "mongoose";

const contactGroupSchema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150,
  },

  nameKey: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 150,
  },

  description: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: "",
  },

  color: {
    type: String,
    default: "#008B69",
    match: /^#[a-fA-F0-9]{6}$/,
  },

  groupType: {
    type: String,
    enum: ["manual"],
    default: "manual",
    immutable: true,
  },

  status: {
    type: String,
    enum: ["active", "archived"],
    default: "active",
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
}, {
  timestamps: true,
  versionKey: false,
});

contactGroupSchema.pre("validate", function () {
  this.nameKey = this.name.trim().toLowerCase();
});

contactGroupSchema.index(
  {
    organization: 1,
    nameKey: 1,
  },
  {
    unique: true,
  }
);

contactGroupSchema.index({
  organization: 1,
  status: 1,
  name: 1,
});

export const ContactGroup =
  mongoose.models.ContactGroup ||
  mongoose.model(
    "ContactGroup",
    contactGroupSchema
  );
