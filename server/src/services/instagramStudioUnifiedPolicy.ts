export const REQUIRED_INSTAGRAM_SCOPES = ["instagram_basic", "instagram_content_publish"] as const;
export type AssignedAccount = { userId:string; username:string };

export function identifier(value:unknown):string {
  if (typeof value === "string" && /^\d{1,30}$/.test(value)) return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return String(value);
  throw new Error("META_INVALID_IDENTIFIER");
}

export function unifiedLoginUrl(config:{id:string;configId:string;redirect:string}, state:string):string {
  if (!/^[0-9a-f]{64}$/.test(state)) throw new Error("INVALID_OAUTH_STATE");
  identifier(config.id); identifier(config.configId);
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.search = new URLSearchParams({
    client_id:config.id, config_id:config.configId, display:"popup",
    override_default_response_type:"true", redirect_uri:config.redirect,
    response_type:"code", state, prompt:"login"
  }).toString();
  return url.toString();
}

export function validateUnifiedToken(debug:any, appId:string, now=Date.now()):Date|null {
  if (!debug || debug.is_valid !== true || identifier(debug.app_id) !== appId)
    throw new Error("META_TOKEN_APP_MISMATCH");
  if (!Array.isArray(debug.scopes) || !REQUIRED_INSTAGRAM_SCOPES.every(s=>debug.scopes.includes(s)))
    throw new Error("META_PUBLISH_PERMISSION_NOT_GRANTED");
  // An explicit zero is Meta's non-expiring value. Never infer it from a
  // missing expiration field. Also honor any separate data access expiration.
  if (typeof debug.expires_at !== "number" || !Number.isSafeInteger(debug.expires_at) || debug.expires_at < 0)
    throw new Error("META_TOKEN_EXPIRY_UNKNOWN");
  const expirations=[debug.expires_at];
  if (debug.data_access_expires_at !== undefined) {
    if (typeof debug.data_access_expires_at !== "number" || !Number.isSafeInteger(debug.data_access_expires_at) || debug.data_access_expires_at < 0)
      throw new Error("META_DATA_ACCESS_EXPIRY_UNKNOWN");
    expirations.push(debug.data_access_expires_at);
  }
  const finite=expirations.filter(n=>n>0);
  if (!finite.length) return null;
  const deadline=Math.min(...finite)*1000;
  if (deadline <= now || !Number.isFinite(new Date(deadline).getTime())) throw new Error("META_TOKEN_EXPIRED");
  return new Date(deadline);
}

export function parseAssignedAccounts(data:unknown):AssignedAccount[] {
  if (!Array.isArray(data)) throw new Error("META_ASSIGNED_ACCOUNTS_INVALID");
  return data.map(item=>{
    const userId=identifier(item?.id);
    if (typeof item?.username !== "string" || !/^[a-zA-Z0-9_.]{1,64}$/.test(item.username))
      throw new Error("META_ASSIGNED_ACCOUNT_INVALID");
    return {userId,username:item.username};
  });
}
