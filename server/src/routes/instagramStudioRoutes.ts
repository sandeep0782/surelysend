import { Router, type Request, type Response, type NextFunction } from "express";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { authenticateUser, requireSuperAdmin } from "../middleware/authMiddleware.js";
import { Organization } from "../models/Organization.js";
import { InstagramStudioAccount as Account, InstagramStudioPost as Post, InstagramStudioOAuthState as State, InstagramStudioGrant as Grant, ensureInstagramStudioIndexes } from "../models/InstagramStudio.js";
import { studioConfig, exchangeCode, encryptInstagramToken, decryptInstagramToken, graph, generateInstagramCaption, eligibleInstagramConnection, StudioError } from "../services/instagramStudioMeta.js";
import { unifiedLoginUrl, type AssignedAccount } from "../services/instagramStudioUnifiedPolicy.js";
import { MAX_IMAGE_BYTES, isJpeg, scheduledDate } from "../services/instagramStudioPolicy.js";

const router = Router();
const hash = (value:string) => createHash("sha256").update(value).digest("hex");
const objectId = (value:unknown): value is string => typeof value === "string" && /^[0-9a-f]{24}$/i.test(value);
const accountFields = "_id instagramUserId username active expiresAt provider appId configId";
const postFields = "_id account caption status scheduledAt attempts lastError mediaId permalink publishedAt createdAt authMode appId configId";

const fail = (res:Response, status:number, message:string) => { res.status(status).json({ success:false, message }); };
const ok = (res:Response, data:unknown) => { res.json({ success:true, data }); };
function csrf(user:string, bucket = Math.floor(Date.now() / 21600000)) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new StudioError("AUTH_CONFIGURATION_MISSING");
  return createHmac("sha256", secret).update("instagram-studio:" + user + ":" + bucket).digest("hex");
}
function validCsrf(req:Request) {
  const received = req.body?.csrf;
  if (!req.authUser || typeof received !== "string" || !/^[a-f0-9]{64}$/.test(received)) return false;
  const bucket = Math.floor(Date.now() / 21600000);
  return [bucket, bucket-1].some(b => timingSafeEqual(Buffer.from(received,"hex"),Buffer.from(csrf(req.authUser!.id,b),"hex")));
}
function safe(fn:(req:Request,res:Response)=>Promise<void>) {
  return async (req:Request,res:Response) => {
    try { await fn(req,res); }
    catch (error) {
      // Never log Meta responses, query strings, user tokens or image bytes.
      fail(res, error instanceof StudioError ? 400 : 500, error instanceof StudioError ? error.code : "INSTAGRAM_STUDIO_REQUEST_FAILED");
    }
  };
}

// Meta must be able to fetch this exact image URL without a SurelySend login.
// Random 256-bit capability; draft and cancelled images are never publicly served.
router.get("/media/probe", (_req,res) => {
  res.set({ "Content-Type":"image/jpeg", "Cache-Control":"no-store", "Cross-Origin-Resource-Policy":"cross-origin", "X-Content-Type-Options":"nosniff" });
  res.send(Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAAgACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6rooorIxCiiigAooooAKKKKAP/9k=","base64"));
});
router.get("/media/:key", safe(async (req,res) => {
  const key = req.params.key;
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) return fail(res,404,"Not found");
  const post = await Post.findOne({ imageKey:key, $or:[
    { status:"publishing", claimedAt:{ $gte:new Date(Date.now()-10*60_000) } },
    { status:"scheduled", attempts:{$gt:0}, scheduledAt:{ $gte:new Date(Date.now()-15*60_000) } },
    { status:"published", publishedAt:{ $gte:new Date(Date.now()-60*60_000) } }
  ] }).select("+image");
  if (!post?.image) return fail(res,404,"Not found");
  res.set({ "Content-Type":"image/jpeg", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff",
    "Cross-Origin-Resource-Policy":"cross-origin", "Content-Security-Policy":"default-src 'none'" });
  res.send(Buffer.from(post.image));
}));
router.use(authenticateUser, requireSuperAdmin);
router.use(async (_req,res,next)=>{ try { await ensureInstagramStudioIndexes(); next(); } catch { fail(res,503,"Social Studio database indexes are unavailable."); } });
router.use((_req,res,next) => { res.setHeader("Cache-Control","no-store"); next(); });
router.use((req,res,next) => {
  if (req.method === "GET" || validCsrf(req)) return next();
  fail(res,403,"Request verification expired. Refresh Social Studio and try again.");
});
router.get("/config", safe(async (req,res) => {
  const config = studioConfig();
  const organizations = await Organization.find({status:"active"}).select("_id name").sort({name:1}).lean();
  ok(res,{ oauthConfigured:config.oauth, mediaConfigured:config.media, liveEnabled:config.live, aiConfigured:Boolean(process.env.GEMINI_API_KEY),
    callbackOrigin:config.oauth?new URL(config.redirect).origin:"",csrf:csrf(req.authUser!.id), organizations });
}));
router.post("/oauth/complete", safe(async (req,res) => {
  const { state, code } = req.body || {};
  if (typeof state !== "string" || !/^[a-f0-9]{64}$/.test(state) || typeof code !== "string" || code.length < 1 || code.length > 4096) return fail(res,400,"Invalid Instagram authorization.");
  const config=studioConfig();
  if(!config.oauth)return fail(res,409,"Instagram Unified Login configuration incomplete.");
  const pending = await State.findOneAndDelete({stateHash:hash(state),user:req.authUser!.id,
    appId:config.id,configId:config.configId,redirect:config.redirect,expiresAt:{$gt:new Date()}});
  if (!pending || !await Organization.exists({_id:pending.organization,status:"active"})) return fail(res,400,"Authorization expired. Connect again.");
  const data=await exchangeCode(code);
  const org=String(pending.organization);
  const grant=randomBytes(32).toString("hex"), grantHash=hash(grant);
  await Grant.create({grantHash,organization:org,user:req.authUser!.id,
    appId:config.id,configId:config.configId,clientBusinessId:data.clientBusinessId,
    accounts:data.accounts,tokenExpiresAt:data.expiresAt,expiresAt:new Date(Date.now()+10*60_000),
    ...encryptInstagramToken(data.token,org,"grant-"+grantHash,config.id,config.configId)});
  // Only the opaque one-time selection handle and account names are sent to the UI.
  ok(res,{organizationId:org,grant,accounts:data.accounts});
}));
router.post("/oauth/choose",safe(async(req,res)=>{
  const {grant,userId}=req.body||{};
  if(typeof grant!=="string" || !/^[a-f0-9]{64}$/.test(grant) || typeof userId!=="string" || !/^\d{1,30}$/.test(userId))
    return fail(res,400,"Select an authorized Instagram account.");
  const config=studioConfig(), grantHash=hash(grant);
  if(!config.oauth)return fail(res,409,"Instagram Unified Login configuration incomplete.");
  const pending=await Grant.findOneAndDelete({grantHash,user:req.authUser!.id,appId:config.id,configId:config.configId,
    expiresAt:{$gt:new Date()},"accounts.userId":userId,
    $or:[{tokenExpiresAt:{$type:10}},{tokenExpiresAt:{$gt:new Date()}}]})
    .select("+tokenEncrypted +tokenIv +tokenAuthTag");
  if(!pending || !await Organization.exists({_id:pending.organization,status:"active"}))
    return fail(res,400,"Account selection expired. Connect again.");
  const org=String(pending.organization);
  const chosen=(pending.accounts as AssignedAccount[]).find(a=>a.userId===userId);
  if(!chosen)return fail(res,400,"The account was not authorized.");
  const existing=await Account.findOne({instagramUserId:userId});
  if(existing && String(existing.organization)!==org)
    return fail(res,409,"This Instagram account is already associated with another organization.");
  const token=decryptInstagramToken({provider:"unified",organization:org,instagramUserId:"grant-"+grantHash,
    appId:config.id,configId:config.configId,tokenEncrypted:pending.tokenEncrypted,tokenIv:pending.tokenIv,tokenAuthTag:pending.tokenAuthTag});
  try {
    await Account.findOneAndUpdate({instagramUserId:userId,organization:org},{
      $set:{provider:"unified",username:chosen.username,appId:config.id,configId:config.configId,
        clientBusinessId:pending.clientBusinessId,active:true,expiresAt:pending.tokenExpiresAt,connectedBy:req.authUser!.id,
        ...encryptInstagramToken(token,org,userId,config.id,config.configId)},
      $setOnInsert:{instagramUserId:userId,organization:org}
    },{upsert:true,runValidators:true});
  }catch(error:any){
    if(error?.code===11000)return fail(res,409,"Instagram account is already associated with another organization.");
    throw error;
  }
  ok(res,{organizationId:org,username:chosen.username});
}));

router.use("/:organizationId", async (req:Request,res:Response,next:NextFunction) => {
  try {
    const org = req.params.organizationId;
    if (!objectId(org) || !await Organization.exists({_id:org,status:"active"})) return fail(res,404,"Active organization not found.");
    res.locals.org = org;
    next();
  } catch { fail(res,500,"Organization verification failed."); }
});
router.post("/:organizationId/oauth/start", safe(async (req,res) => {
  const config = studioConfig();
  if (!config.oauth) return fail(res,409,"Instagram app configuration is incomplete.");
  const state = randomBytes(32).toString("hex");
  await State.create({stateHash:hash(state),organization:res.locals.org,user:req.authUser!.id,appId:config.id,configId:config.configId,redirect:config.redirect,expiresAt:new Date(Date.now()+10*60_000)});
  ok(res,{url:unifiedLoginUrl(config,state)});
}));
router.get("/:organizationId/accounts", safe(async (_req,res) => {
  const config=studioConfig();
  const accounts=await Account.find({organization:res.locals.org}).select(accountFields).sort({username:1}).lean();
  ok(res,accounts.map((a:any)=>({_id:a._id,instagramUserId:a.instagramUserId,username:a.username,active:a.active,
    expiresAt:a.expiresAt,provider:a.provider||"standalone",
    eligible:config.oauth && a.active && a.provider==="unified" && a.appId===config.id && a.configId===config.configId &&
      (a.expiresAt===null || new Date(a.expiresAt).getTime()>Date.now())})));
}));
router.post("/:organizationId/accounts/:id/disconnect", safe(async (req,res) => {
  const org = res.locals.org, id = req.params.id;
  if (!objectId(id)) return fail(res,404,"Account not found.");
  if (await Post.exists({organization:org,account:id,status:{$in:["scheduled","publishing"]}})) return fail(res,409,"Cancel scheduled posts and wait for active publishing before disconnecting.");
  const result = await Account.updateOne({_id:id,organization:org}, {$set:{active:false},$unset:{tokenEncrypted:1,tokenIv:1,tokenAuthTag:1}});
  if (!result.matchedCount) return fail(res,404,"Account not found.");
  ok(res,{disconnected:true});
}));
router.post("/:organizationId/caption", safe(async (req,res) => {
  const brief = req.body?.brief, language = req.body?.language;
  if (typeof brief !== "string" || !brief.trim() || brief.length > 1500 || !["English","Hindi","Hinglish","Gujarati"].includes(language)) return fail(res,400,"Enter a brief of up to 1500 characters and a supported language.");
  ok(res,{caption:await generateInstagramCaption(brief.trim(),language)});
}));
router.get("/:organizationId/posts", safe(async (_req,res) => {
  const config=studioConfig();
  const posts=await Post.find({organization:res.locals.org}).select(postFields).sort({createdAt:-1}).limit(100).lean();
  ok(res,posts.map((p:any)=>({...p,eligible:p.authMode==="unified"&&p.appId===config.id&&p.configId===config.configId})));
}));
router.post("/:organizationId/posts", safe(async (req,res) => {
  const org = res.locals.org, { accountId, caption, imageBase64, requestId } = req.body || {};
  if (!objectId(accountId) || typeof caption !== "string" || caption.length > 2200 || typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId)) return fail(res,400,"Invalid draft fields.");
  const existing = await Post.findOne({organization:org,requestId}).select(postFields);
  if (existing) return ok(res,existing);
  if (!await Account.exists({_id:accountId,organization:org,...eligibleInstagramConnection()})) return fail(res,404,"Connect an Instagram account.");
  if (typeof imageBase64 !== "string" || imageBase64.length > Math.ceil(MAX_IMAGE_BYTES/3)*4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) return fail(res,400,"Use a JPEG image of at most 650 KB.");
  const image = Buffer.from(imageBase64,"base64");
  if (!isJpeg(image)) return fail(res,400,"The image is not a supported Instagram JPEG.");
  try {
    const config=studioConfig();
    const created = await Post.create({organization:org,account:accountId,authMode:"unified",appId:config.id,configId:config.configId,createdBy:req.authUser!.id,caption:caption.trim(),image,imageKey:randomBytes(32).toString("hex"),requestId});
    ok(res,{_id:created.id,status:created.status});
  } catch(error:any) {
    if (error?.code === 11000) {
      const prior = await Post.findOne({organization:org,requestId}).select(postFields);
      if (prior) return ok(res,prior);
    }
    throw error;
  }
}));
router.get("/:organizationId/posts/:id/preview", safe(async (req,res) => {
  if (!objectId(req.params.id)) return fail(res,404,"Post not found.");
  const post = await Post.findOne({_id:req.params.id,organization:res.locals.org}).select("+image");
  if (!post?.image) return fail(res,404,"Post image not found.");
  ok(res,{_id:post.id,caption:post.caption,imageBase64:Buffer.from(post.image).toString("base64")});
}));
router.post("/:organizationId/posts/:id/schedule", safe(async (req,res) => {
  const org = res.locals.org, id = req.params.id;
  if (!objectId(id)) return fail(res,404,"Post not found.");
  if (!studioConfig().live) return fail(res,409,"Live publishing is disabled or configuration is incomplete.");
  const date = scheduledDate(req.body?.scheduledAt);
  if (!date || req.body?.confirm !== true) return fail(res,400,"Confirm a date between 30 seconds and 90 days from now.");
  const config=studioConfig();
  const draft = await Post.findOne({_id:id,organization:org,authMode:"unified",appId:config.id,configId:config.configId,status:{$in:["draft","failed","cancelled"]},stage:{$ne:"publish_requested"}});
  if (!draft) return fail(res,409,"Only unpublished drafts, safe failures or cancelled posts can be scheduled.");
  if (!await Account.exists({_id:draft.account,organization:org,...eligibleInstagramConnection(date)})) return fail(res,409,"Reconnect the account: its authorization must remain valid through the scheduled time.");
  const result = await Post.updateOne({_id:id,organization:org,authMode:"unified",appId:config.id,configId:config.configId,status:draft.status,stage:{$ne:"publish_requested"}},{$set:{
    status:"scheduled",scheduledAt:date,nextAttemptAt:date,attempts:0,claimId:"",claimedAt:null,stage:"",containerId:"",lastError:""
  }});
  if (!result.modifiedCount) return fail(res,409,"Post state changed. Refresh and retry.");
  ok(res,{scheduledAt:date});
}));
router.post("/:organizationId/posts/:id/cancel", safe(async (req,res) => {
  if (!objectId(req.params.id)) return fail(res,404,"Post not found.");
  const result = await Post.updateOne({_id:req.params.id,organization:res.locals.org,status:"scheduled"},{$set:{status:"cancelled",nextAttemptAt:null}});
  if (!result.modifiedCount) return fail(res,409,"Only waiting posts can be cancelled.");
  ok(res,{cancelled:true});
}));
router.post("/:organizationId/posts/:id/reconcile", safe(async (req,res) => {
  if (!objectId(req.params.id)) return fail(res,404,"Post not found.");
  const config=studioConfig();
  const p = await Post.findOne({_id:req.params.id,organization:res.locals.org,authMode:"unified",appId:config.id,configId:config.configId,status:"uncertain",stage:"publish_requested"});
  if (!p?.containerId) return fail(res,409,"No uncertain publication container is available.");
  const a = await Account.findOne({_id:p.account,organization:res.locals.org,...eligibleInstagramConnection()}).select("+tokenEncrypted +tokenIv +tokenAuthTag");
  if (!a) return fail(res,409,"Reconnect the account.");
  const status = await graph(p.containerId,decryptInstagramToken(a),{fields:"status_code"});
  if (status.status_code !== "PUBLISHED") return fail(res,409,"Meta has not confirmed publication. Check Instagram manually; do not blindly repost.");
  await Post.updateOne({_id:p.id,status:"uncertain"},{$set:{status:"published",lastError:"Confirmed by Meta container; media ID unavailable."}});
  ok(res,{published:true});
}));
export default router;
