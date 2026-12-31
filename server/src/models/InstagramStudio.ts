import mongoose, { Schema } from "mongoose";

const id = { type: Schema.Types.ObjectId, required: true, index: true };
const account = new Schema({
  organization: { ...id, ref: "Organization", immutable: true },
  instagramUserId: { type: String, required: true, unique: true, immutable: true },
  username: { type: String, required: true },
  appId: { type: String, required: true },
  provider: { type: String, enum:["standalone","unified"] },
  configId: { type: String },
  clientBusinessId: { type: String },
  active: { type: Boolean, default: true },
  expiresAt: { type: Date, default: null },
  tokenEncrypted: { type: String, select: false },
  tokenIv: { type: String, select: false },
  tokenAuthTag: { type: String, select: false },
  connectedBy: { ...id, ref: "User" },
}, { timestamps: true });
const state = new Schema({
  stateHash: { type: String, required: true, unique: true },
  appId: { type:String },
  configId: { type:String },
  redirect: { type:String },
  organization: { ...id, ref: "Organization" },
  user: { ...id, ref: "User" },
  expiresAt: { type: Date, expires: 0, required: true },
});
// Temporary encrypted grant, scoped to the authenticated admin and org.
const grant = new Schema({
  grantHash: { type:String, required:true, unique:true },
  organization: { ...id, ref:"Organization" },
  user: { ...id, ref:"User" },
  appId: { type:String, required:true },
  configId: { type:String, required:true },
  clientBusinessId: { type:String, required:true },
  tokenExpiresAt: { type:Date, default:null },
  tokenEncrypted: { type:String, required:true, select:false },
  tokenIv: { type:String, required:true, select:false },
  tokenAuthTag: { type:String, required:true, select:false },
  accounts: [{ _id:false, userId:{type:String,required:true}, username:{type:String,required:true} }],
  expiresAt: { type: Date, expires:0, required:true },
});
const post = new Schema({
  organization: { ...id, ref: "Organization", immutable: true },
  account: { ...id, ref: "InstagramStudioAccount", immutable: true },
  createdBy: { ...id, ref: "User", immutable: true },
  caption: { type: String, maxlength: 2200, default: "" },
  image: { type: Buffer, select: false, required: true },
  imageKey: { type: String, required: true, unique: true, select: false },
  requestId: { type: String, required: true, immutable: true },
  authMode: { type: String, enum:["unified"], immutable:true },
  appId: { type:String, immutable:true },
  configId: { type:String, immutable:true },
  status: { type: String, enum: ["draft","scheduled","publishing","published","failed","uncertain","cancelled"], default: "draft" },
  scheduledAt: { type: Date, default: null },
  nextAttemptAt: { type: Date, default: null },
  attempts: { type: Number, default: 0 },
  claimId: { type: String, default: "" },
  claimedAt: { type: Date, default: null },
  stage: { type: String, enum: ["", "preparing", "publish_requested"], default: "" },
  containerId: { type: String, default: "" },
  mediaId: { type: String, default: "" },
  permalink: { type: String, default: "" },
  publishedAt: { type: Date, default: null },
  lastError: { type: String, default: "" },
}, { timestamps: true });
post.index({ organization: 1, requestId: 1 }, { unique: true });
post.index({ status: 1, nextAttemptAt: 1, scheduledAt: 1 });
post.index({ organization: 1, createdAt: -1 });

export const InstagramStudioAccount = mongoose.models.InstagramStudioAccount || mongoose.model("InstagramStudioAccount", account);
export const InstagramStudioOAuthState = mongoose.models.InstagramStudioOAuthState || mongoose.model("InstagramStudioOAuthState", state);
export const InstagramStudioGrant = mongoose.models.InstagramStudioGrant || mongoose.model("InstagramStudioGrant",grant);
export const InstagramStudioPost = mongoose.models.InstagramStudioPost || mongoose.model("InstagramStudioPost", post);

let indexes: Promise<void> | undefined;
export function ensureInstagramStudioIndexes(): Promise<void> {
  if (!indexes) indexes = Promise.all([
    InstagramStudioAccount.createIndexes(),
    InstagramStudioOAuthState.createIndexes(),
    InstagramStudioGrant.createIndexes(),
    InstagramStudioPost.createIndexes()
  ]).then(() => undefined).catch(error => { indexes=undefined; throw error; });
  return indexes;
}
