import mongoose, { Schema } from "mongoose";

const customerIdentitySchema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  contact: {
    type: Schema.Types.ObjectId,
    ref: "Contact",
    default: null,
  },

  audienceContact: {
    type: Schema.Types.ObjectId,
    ref: "EmailAudienceContact",
    default: null,
  },

  linkMethod: {
    type: String,
    enum: ["single_source", "email_match", "manual"],
    default: "single_source",
  },

  linkedAt: {
    type: Date,
    default: null,
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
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

customerIdentitySchema.pre("validate", function () {
  if (!this.contact && !this.audienceContact) {
    this.invalidate(
      "contact",
      "At least one existing contact reference is required."
    );
  }
});

// A source contact can belong to only one identity
// within the same organization.

customerIdentitySchema.index(
  {
    organization: 1,
    contact: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      contact: { $type: "objectId" },
    },
  }
);

customerIdentitySchema.index(
  {
    organization: 1,
    audienceContact: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      audienceContact: { $type: "objectId" },
    },
  }
);

customerIdentitySchema.index({
  organization: 1,
  createdAt: -1,
  _id: -1,
});

export const CustomerIdentity =
  mongoose.models.CustomerIdentity ||
  mongoose.model(
    "CustomerIdentity",
    customerIdentitySchema
  );
