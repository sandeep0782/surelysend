import mongoose, {
  Schema,
  Document,
  Types,
  Model,
} from "mongoose";

export interface IGlobalContact extends Document {
  phoneNumber: string;
  createdAt: Date;
  updatedAt: Date;
}

const GlobalContactSchema = new Schema<IGlobalContact>(
  {
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^[1-9]\d{7,14}$/,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

GlobalContactSchema.index(
  { phoneNumber: 1 },
  { unique: true }
);

const GlobalContact: Model<IGlobalContact> =
  mongoose.models.GlobalContact ||
  mongoose.model<IGlobalContact>(
    "GlobalContact",
    GlobalContactSchema
  );

export default GlobalContact;
