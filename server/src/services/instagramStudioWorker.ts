import { randomBytes } from "node:crypto";
import { Organization } from "../models/Organization.js";
import { InstagramStudioAccount as Account, InstagramStudioPost as Post, ensureInstagramStudioIndexes } from "../models/InstagramStudio.js";
import { studioConfig, graph, decryptInstagramToken, eligibleInstagramConnection, StudioError } from "./instagramStudioMeta.js";
import { MAX_LATENESS_MS, publicationDisposition } from "./instagramStudioPolicy.js";

let started = false, busy = false;
const wait = (ms:number) => new Promise<void>(resolve=>setTimeout(resolve,ms));
const validId = (value:unknown): value is string => typeof value === "string" && /^\d+$/.test(value);

async function execute(post:any, claimId:string) {
  const filter = {_id:post.id,status:"publishing",claimId};
  let publishRequested = false;
  try {
    const config = studioConfig();
    if (!config.live) throw new StudioError("LIVE_PUBLISHING_DISABLED");
    if (!await Organization.exists({_id:post.organization,status:"active"})) throw new StudioError("ORGANIZATION_INACTIVE");
    const account = await Account.findOne({_id:post.account,organization:post.organization,...eligibleInstagramConnection()})
      .select("+tokenEncrypted +tokenIv +tokenAuthTag");
    if (!account) throw new StudioError("INSTAGRAM_RECONNECT_REQUIRED");
    const token=decryptInstagramToken(account);
    // SUATs are not refreshed via the old instagram.com token exchange.
    // Expired/revoked connections must be authorized again by the owner.
    let container = post.containerId;
    if (!container) {
      const created = await graph(account.instagramUserId+"/media",token,{
        image_url:config.mediaBase+"/"+post.imageKey,caption:post.caption
      },true);
      if (!validId(created.id)) throw new StudioError("META_CONTAINER_INVALID");
      container = created.id;
      const saved = await Post.updateOne(filter,{$set:{containerId:container}});
      if (!saved.modifiedCount) return;
    }
    let ready = false;
    for(let i=0;i<5;i++) {
      const state = await graph(container,token,{fields:"status_code"});
      if (state.status_code === "FINISHED") { ready=true; break; }
      if (state.status_code === "PUBLISHED") {
        // May occur following an unusual provider response; never publish it again.
        await Post.updateOne(filter,{$set:{status:"uncertain",stage:"publish_requested",lastError:"Container already published; reconcile on Instagram."}});
        return;
      }
      if (["ERROR","EXPIRED"].includes(state.status_code)) throw new StudioError("META_CONTAINER_"+state.status_code);
      await wait(3000);
    }
    if (!ready) throw new StudioError("META_CONTAINER_NOT_READY",true);
    if (!studioConfig().live || !await Account.exists({_id:account.id,organization:post.organization,...eligibleInstagramConnection(),tokenEncrypted:account.tokenEncrypted})
      || !await Organization.exists({_id:post.organization,status:"active"})) throw new StudioError("CONNECTION_DISABLED");
    // Irreversible boundary. Record before the external call. No automatic
    // second media_publish call after this point, including network timeouts.
    const requested = await Post.updateOne({...filter,stage:"preparing"},{$set:{stage:"publish_requested"}});
    if (!requested.modifiedCount) return;
    publishRequested = true;
    const result = await graph(account.instagramUserId+"/media_publish",token,{creation_id:container},true);
    if (!validId(result.id)) throw new StudioError("META_PUBLISH_RESPONSE_UNCERTAIN");
    const saved = await Post.updateOne(filter,{$set:{status:"published",mediaId:result.id,publishedAt:new Date(),lastError:"",nextAttemptAt:null}});
    if (!saved.modifiedCount) return;
    // A permalink is helpful, but failure to fetch it must not retry publishing.
    try {
      const details = await graph(result.id,token,{fields:"permalink"});
      const link = new URL(String(details.permalink));
      if (link.protocol === "https:" && ["instagram.com","www.instagram.com"].includes(link.hostname))
        await Post.updateOne({_id:post.id,status:"published"},{$set:{permalink:link.toString()}});
    } catch {}
  } catch(error) {
    const code = error instanceof StudioError ? error.code : "STUDIO_EXECUTION_FAILED";
    const status = publicationDisposition(publishRequested,post.attempts,error instanceof StudioError && error.retryable,new Date(post.scheduledAt).getTime());
    const retry = status === "scheduled";
    await Post.updateOne(filter,{$set:{
      status,
      lastError:publishRequested?"Publication outcome uncertain. Verify Instagram before taking further action.":code,
      nextAttemptAt:retry?new Date(Date.now()+30_000*post.attempts):null,
      ...(publishRequested?{}:{stage:"",claimId:"",claimedAt:null})
    }});
  }
}
export async function pollInstagramStudio() {
  if (busy || !studioConfig().live) return;
  busy = true;
  try {
    // A crashed job that never crossed the publish boundary may safely fail.
    // A crashed job that may have published requires reconciliation.
    const config=studioConfig();
    const scope={authMode:"unified",appId:config.id,configId:config.configId};
    const stale = new Date(Date.now()-5*60_000);
    await Post.updateMany({...scope,status:"publishing",stage:"publish_requested",claimedAt:{$lt:stale}},{$set:{status:"uncertain",lastError:"Worker stopped during publish. Verify Instagram."}});
    await Post.updateMany({...scope,status:"publishing",stage:"preparing",claimedAt:{$lt:stale}},{$set:{status:"failed",stage:"",lastError:"Worker stopped before publishing.",claimId:""}});
    const now = new Date(), cutoff = new Date(now.getTime()-MAX_LATENESS_MS);
    await Post.updateMany({...scope,status:"scheduled",scheduledAt:{$lt:cutoff}},{$set:{status:"failed",lastError:"MISSED_SCHEDULE_WINDOW",nextAttemptAt:null}});
    // Atomic claim is safe across several Node processes.
    const claimId = randomBytes(16).toString("hex");
    const post = await Post.findOneAndUpdate({
      ...scope,status:"scheduled",stage:{$ne:"publish_requested"},scheduledAt:{$gte:cutoff,$lte:now},nextAttemptAt:{$lte:now}
    },{$set:{status:"publishing",claimId,claimedAt:now,stage:"preparing"},$inc:{attempts:1}},
      {new:true,sort:{scheduledAt:1,_id:1}}).select("+imageKey");
    if (post) await execute(post,claimId);
  } catch { console.error("[INSTAGRAM STUDIO] Worker poll failed; no blind publish retry."); }
  finally { busy=false; }
}
async function init() {
  // Unique indexes must exist before any live claims.
  await ensureInstagramStudioIndexes();
  void pollInstagramStudio();
  const timer = setInterval(()=>void pollInstagramStudio(),5000);
  timer.unref();
  console.log("[INSTAGRAM STUDIO] Scheduling worker ready.");
}
export function startInstagramStudioWorker() {
  if (started || !studioConfig().live) return;
  started=true;
  void init().catch(()=>console.error("[INSTAGRAM STUDIO] Worker initialization failed; publishing disabled until restart."));
}
