import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import argon2 from "argon2";
import { z } from "zod";
import { authenticateUser } from "../middleware/authMiddleware.js";
import { User } from "../models/User.js";
import { ActivityLog } from "../models/ActivityLog.js";
import { Organization } from "../models/Organization.js";
import { EmailCampaign, EmailSender } from "../models/EmailCampaignModels.js";
import { EmailMarketingStrategy } from "../models/EmailMarketingStrategy.js";
import { MarketingProduct } from "../models/MarketingProduct.js";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";
import VoiceCampaign from "../models/VoiceCampaign.js";
import { VoiceAgent } from "../models/VoiceAgent.js";
import { logActivity } from "../services/activityLogService.js";

const router = Router();
const managedRoles = ["campaign-manager", "viewer"] as const;
router.use(authenticateUser, (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (!req.authUser?.organizationId || !["organization-admin","campaign-manager","viewer"].includes(req.authUser.role)) {
    res.status(403).json({success:false,message:"Organization access required."}); return;
  }
  if (!["GET","HEAD"].includes(req.method) && (req.get("Sec-Fetch-Site")==="cross-site" || !req.is("application/json"))) {
    res.status(403).json({success:false,message:"Same-origin JSON required."}); return;
  }
  next();
});
router.get("/summary", async (req,res) => {
  const organization = req.authUser!.organizationId!;
  const filter = { organization };
  const [emailCampaigns, strategies, products, collections, voiceCampaigns, voiceAgents] = await Promise.all([
    EmailCampaign.countDocuments(filter), EmailMarketingStrategy.countDocuments(filter), MarketingProduct.countDocuments(filter),
    MarketingProductCollection.countDocuments(filter), VoiceCampaign.countDocuments(filter), VoiceAgent.countDocuments(filter)
  ]);
  res.json({success:true,data:{emailCampaigns,strategies,products,collections,voiceCampaigns,voiceAgents}});
});
router.get("/settings", async (req,res) => {
  const id = req.authUser!.organizationId!;
  const [organization, senders] = await Promise.all([
    Organization.findById(id).select("name email phone website status").lean(),
    EmailSender.find({organization:id}).select("name fromEmail verificationStatus enabled provider").limit(100).lean()
  ]);
  res.json({success:true,data:{organization,senders}});
});
router.use("/team", (req,res,next) => {
  if(req.authUser?.role !== "organization-admin") { res.status(403).json({success:false,message:"Organization Admin access required."}); return; }
  next();
});
router.get("/team", async (req,res) => {
  const page = Math.max(1,Math.min(10000,parseInt(String(req.query.page),10)||1));
  const filter = {organization:req.authUser!.organizationId};
  const [users,total] = await Promise.all([
    User.find(filter).select("name email role status createdAt").sort({createdAt:-1,_id:-1}).skip((page-1)*25).limit(25).lean(),
    User.countDocuments(filter)
  ]);
  res.json({success:true,data:{users,total,page,pageSize:25}});
});
router.post("/team", rateLimit({ windowMs:60_000, limit:10, keyGenerator:req=>req.authUser!.id,
  message:{success:false,message:"Too many account creation attempts. Try again in one minute."} }), async (req,res) => {
  const input=z.object({name:z.string().trim().min(2).max(150),email:z.email().max(254),password:z.string().min(12).max(128),role:z.enum(managedRoles)}).strict().safeParse(req.body);
  if(!input.success){res.status(400).json({success:false,message:"Invalid team account. Password must be 12–128 characters."});return;}
  const actor=req.authUser!;
  try {
    const user=await User.create({name:input.data.name,email:input.data.email.toLowerCase(),passwordHash:await argon2.hash(input.data.password,{type:argon2.argon2id}),role:input.data.role,organization:actor.organizationId,status:"inactive"});
    await logActivity({actorId:actor.id,action:"organization.team.created",resourceType:"user",resourceId:String(user._id),description:"Created organization team account",changes:{organizationId:actor.organizationId,role:user.role,status:user.status}});
    res.status(201).json({success:true,data:{_id:user._id,name:user.name,email:user.email,role:user.role,status:user.status}});
  } catch(e) {
    if((e as {code?:number}).code===11000){res.status(409).json({success:false,message:"Unable to create this account with the supplied email."});return;}
    throw e;
  }
});
router.patch("/team/:id", async (req,res) => {
  const actor=req.authUser!;
  const id=String(req.params.id);
  const input=z.object({role:z.enum(managedRoles).optional(),status:z.enum(["active","inactive","suspended"]).optional()}).strict().refine(v=>!!v.role||!!v.status).safeParse(req.body);
  if(!/^[a-f0-9]{24}$/i.test(id)||id===actor.id||!input.success){res.status(400).json({success:false,message:"Invalid team change."});return;}
  const user=await User.findOneAndUpdate({_id:id,organization:actor.organizationId,role:{$in:managedRoles}},{$set:input.data},{returnDocument:"after",runValidators:true}).select("name email role status").lean();
  if(!user){res.status(404).json({success:false,message:"Manageable team member not found."});return;}
  await logActivity({actorId:actor.id,action:"organization.team.updated",resourceType:"user",resourceId:id,description:"Updated organization team permissions",changes:{organizationId:actor.organizationId,...input.data}});
  res.json({success:true,data:user});
});
router.get("/activity", async(req,res) => {
  if(req.authUser?.role!=="organization-admin"){res.status(403).json({success:false,message:"Organization Admin access required."});return;}
  const rows=await ActivityLog.find({"changes.organizationId":req.authUser.organizationId,action:/^organization\./}).select("actor action resourceType resourceId description createdAt").populate("actor","name").sort({createdAt:-1}).limit(100).lean();
  res.json({success:true,data:rows});
});
router.use((err:unknown,_req:import("express").Request,res:import("express").Response,_next:import("express").NextFunction)=>{
  console.error("[Organization workspace] Request failed",err instanceof Error?err.name:"Unknown error");
  res.status(500).json({success:false,message:"Workspace operation failed."});
});
export default router;
