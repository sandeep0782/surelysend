import mongoose, { Schema } from "mongoose";

const contactGroupMemberSchema = new Schema({
  organization: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: true,
    immutable: true,
  },

  group: {
    type: Schema.Types.ObjectId,
    ref: "ContactGroup",
    required: true,
    immutable: true,
  },

  identity: {
    type: Schema.Types.ObjectId,
    ref: "CustomerIdentity",
    required: true,
    immutable: true,
  },

  addedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
}, {
  timestamps: true,
  versionKey: false,
});

// A customer cannot be added to the same group twice.

contactGroupMemberSchema.index(
  {
    organization: 1,
    group: 1,
    identity: 1,
  },
  {
    unique: true,
  }
);

contactGroupMemberSchema.index({
  organization: 1,
  identity: 1,
  group: 1,
});

contactGroupMemberSchema.index({
  organization: 1,
  group: 1,
  createdAt: -1,
});

export const ContactGroupMember =
  mongoose.models.ContactGroupMember ||
  mongoose.model(
    "ContactGroupMember",
    contactGroupMemberSchema
  );
