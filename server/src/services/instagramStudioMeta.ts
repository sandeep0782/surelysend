import { createHmac } from "node:crypto";
import { identifier, parseAssignedAccounts, validateUnifiedToken, type AssignedAccount } from "./instagramStudioUnifiedPolicy.js";
import { encryptMetaAppSecret, decryptMetaAppSecret } from "./metaCredentialService.js";

export class StudioError extends Error {
  constructor(public readonly code: string, public readonly retryable = false) { super(code); }
}
export function studioConfig() {
  const id = process.env.INSTAGRAM_APP_ID || "";
  const secret = process.env.INSTAGRAM_APP_SECRET || "";
  const configId = process.env.INSTAGRAM_LOGIN_CONFIG_ID || "";
  const redirect = process.env.INSTAGRAM_REDIRECT_URI || "";
  const version = process.env.INSTAGRAM_GRAPH_VERSION || "";
  const mediaBase = (process.env.INSTAGRAM_PUBLIC_MEDIA_BASE_URL || "").replace(/\/+$/, "");
  let oauth = false, media = false;
  try {
    const u = new URL(redirect);
    oauth = /^\d+$/.test(id) && /^\d+$/.test(configId) && Boolean(secret) && /^v\d+\.\d+$/.test(version) &&
      u.protocol === "https:" &&
      u.pathname === "/admin/social-studio" && !u.search && !u.hash && !u.username && !u.password &&
      /^[0-9a-f]{64}$/i.test(process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY || "");
  } catch {}
  try { const u = new URL(mediaBase); media = u.protocol === "https:" && u.pathname.endsWith("/instagram-studio/media") && !u.search && !u.hash && !u.username && !u.password; } catch {}
  return { id, secret, configId, redirect, version, mediaBase, oauth, media,
    live: oauth && media && process.env.INSTAGRAM_UNIFIED_PUBLISH_ENABLED === "true" };
}
async function request(url: string, init: RequestInit = {}): Promise<any> {
  let response: Response;
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(20000), redirect: "error" }); }
  catch { throw new StudioError("META_NETWORK_FAILURE", true); }
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.error || !body) {
    const code = Number(body?.error?.code);
    throw new StudioError("META_REQUEST_FAILED_" + response.status + (Number.isSafeInteger(code) ? "_" + code : ""),
      response.status >= 500 || response.status === 429 || body?.error?.is_transient === true);
  }
  return body;
}
export function graph(path: string, token: string, fields?: Record<string,string>, post = false) {
  const { version, secret } = studioConfig();
  if (!/^v\d+\.\d+$/.test(version) || !secret) throw new StudioError("META_GRAPH_NOT_CONFIGURED");
  // Only fixed edges and previously validated numeric account/container IDs.
  if (!/^(?:me(?:\/assigned_instagram_accounts)?|\d+(?:\/(?:media|media_publish))?)$/.test(path)) throw new StudioError("META_GRAPH_PATH_INVALID");
  const url = new URL("https://graph.facebook.com/" + version + "/" + path);
  const params = new URLSearchParams(fields);
  params.set("appsecret_proof",createHmac("sha256",secret).update(token).digest("hex"));
  if (!post) url.search=params.toString();
  return request(url.toString(), { headers: { Authorization: "Bearer " + token }, ...(post ? { method: "POST", body: params } : {}) });
}

export async function exchangeCode(code: string) {
  const config = studioConfig();
  if (!config.oauth) throw new StudioError("INSTAGRAM_OAUTH_NOT_CONFIGURED");
  // Unified Login code exchange: a Meta app secret, not standalone Instagram credentials.
  const url=new URL("https://graph.facebook.com/"+config.version+"/oauth/access_token");
  url.search=new URLSearchParams({client_id:config.id,client_secret:config.secret,redirect_uri:config.redirect,code}).toString();
  const result=await request(url.toString());
  if (typeof result.access_token!=="string" || !result.access_token || result.access_token.length>8192)
    throw new StudioError("META_TOKEN_INVALID");
  const token=result.access_token as string;
  const debugUrl=new URL("https://graph.facebook.com/"+config.version+"/debug_token");
  debugUrl.searchParams.set("input_token",token);
  const debug=await request(debugUrl.toString(),{headers:{Authorization:"Bearer "+config.id+"|"+config.secret}});
  let expiresAt:Date|null;
  try { expiresAt=validateUnifiedToken(debug.data,config.id); }
  catch(error) { throw new StudioError(error instanceof Error?error.message:"META_TOKEN_INVALID"); }

  const profile=await graph("me",token,{fields:"client_business_id"});
  let clientBusinessId:string;
  try { clientBusinessId=identifier(profile.client_business_id); }
  catch { throw new StudioError("META_CLIENT_BUSINESS_NOT_AVAILABLE"); }

  const accounts=new Map<string,AssignedAccount>();
  const cursors=new Set<string>();
  let after:string|undefined;
  for(let page=0;page<10;page++) {
    const fields:Record<string,string>={fields:"id,username",limit:"50"};
    if(after)fields.after=after;
    const result=await graph("me/assigned_instagram_accounts",token,fields);
    let list:AssignedAccount[];
    try { list=parseAssignedAccounts(result.data); }
    catch { throw new StudioError("META_ASSIGNED_ACCOUNTS_INVALID"); }
    for(const account of list)accounts.set(account.userId,account);
    if(!result.paging?.next) {
      if(!accounts.size)throw new StudioError("META_NO_ASSIGNED_INSTAGRAM_ACCOUNTS");
      return {token,expiresAt,clientBusinessId,accounts:[...accounts.values()]};
    }
    after=result.paging?.cursors?.after;
    if(typeof after!=="string" || !after || after.length>4096 || cursors.has(after))
      throw new StudioError("META_ASSIGNED_ACCOUNTS_PAGINATION_INVALID");
    cursors.add(after);
  }
  throw new StudioError("META_ASSIGNED_ACCOUNTS_TOO_MANY");
}

function credentialContext(organization:string, userId:string, appId:string, configId:string) {
  return "surelysend:instagram:unified:"+organization+":"+userId+":"+appId+":"+configId;
}
export function encryptInstagramToken(token:string, organization:string, userId:string, appId:string, configId:string) {
  const encrypted=encryptMetaAppSecret(token,credentialContext(organization,userId,appId,configId));
  return {tokenEncrypted:encrypted.appSecretEncrypted,tokenIv:encrypted.appSecretIv,tokenAuthTag:encrypted.appSecretAuthTag};
}
export function decryptInstagramToken(account:any):string {
  if(account.provider!=="unified" || !account.configId)throw new StudioError("INSTAGRAM_RECONNECT_REQUIRED");
  return decryptMetaAppSecret({appSecretEncrypted:account.tokenEncrypted,appSecretIv:account.tokenIv,appSecretAuthTag:account.tokenAuthTag},
    credentialContext(String(account.organization),account.instagramUserId,account.appId,account.configId));
}
export function eligibleInstagramConnection(date:Date=new Date()) {
  const config=studioConfig();
  return {provider:"unified",appId:config.id,configId:config.configId,active:true,
    $or:[{expiresAt:{$type:10}},{expiresAt:{$gt:date}}]};
}

export async function generateInstagramCaption(brief:string, language:string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new StudioError("GEMINI_NOT_CONFIGURED");
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey:key });
  try {
    const result = await ai.models.generateContent({
      model:process.env.GEMINI_SOCIAL_MODEL || process.env.GEMINI_VOICE_MODEL || "gemini-3.5-flash-lite",
      contents:JSON.stringify({ brief, language }),
      config:{ systemInstruction:"Write one Instagram caption in the requested language, with up to 5 relevant hashtags. Stay under 1800 characters. Never invent prices, claims, dates or offers. Return caption only; do not add markdown or commentary.", maxOutputTokens:600, temperature:0.7 }
    });
    if (!result.text?.trim()) throw new StudioError("GEMINI_EMPTY_RESPONSE");
    return result.text.trim().slice(0,2200);
  } catch { throw new StudioError("GEMINI_GENERATION_FAILED"); }
}
