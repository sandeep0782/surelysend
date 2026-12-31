import { test } from "node:test";
import * as assert from "node:assert/strict";
import { unifiedLoginUrl, validateUnifiedToken, parseAssignedAccounts } from "../src/services/instagramStudioUnifiedPolicy.js";
import { exchangeCode, studioConfig } from "../src/services/instagramStudioMeta.js";

const appId="1234567890", configId="9876543210";
const redirect="https://surelysend.com/admin/social-studio";
const now=Date.parse("2027-01-01T00:00:00Z");
const debug={app_id:appId,is_valid:true,scopes:["instagram_basic","instagram_content_publish"],expires_at:0,data_access_expires_at:0};
test("authorization URL follows Unified Login configuration and random state",()=>{
  const state="a".repeat(64);
  const url=new URL(unifiedLoginUrl({id:appId,configId,redirect},state));
  assert.equal(url.origin,"https://www.facebook.com");
  assert.equal(url.pathname,"/dialog/oauth");
  assert.equal(url.searchParams.get("config_id"),configId);
  assert.equal(url.searchParams.get("state"),state);
  assert.equal(url.searchParams.get("redirect_uri"),redirect);
  assert.equal(url.searchParams.get("response_type"),"code");
  assert.equal(url.searchParams.get("override_default_response_type"),"true");
  assert.equal(url.searchParams.has("client_secret"),false);
  assert.equal(url.searchParams.has("scope"),false);
  assert.throws(()=>unifiedLoginUrl({id:appId,configId,redirect},"<STATE>"));
});
test("valid non-expiring token; reject mismatched app, missing publishing permission, invalid or ambiguous expiry",()=>{
  assert.equal(validateUnifiedToken(debug,appId,now),null);
  assert.throws(()=>validateUnifiedToken({...debug,app_id:"999"},appId,now));
  assert.throws(()=>validateUnifiedToken({...debug,is_valid:false},appId,now));
  assert.throws(()=>validateUnifiedToken({...debug,scopes:["instagram_basic"]},appId,now));
  assert.throws(()=>validateUnifiedToken({...debug,expires_at:undefined},appId,now));
  assert.throws(()=>validateUnifiedToken({...debug,expires_at:1},appId,now));
  const expiry=now/1000+3600;
  assert.equal(validateUnifiedToken({...debug,expires_at:expiry,data_access_expires_at:expiry-100},appId,now)?.getTime(),(expiry-100)*1000);
});
test("assigned Instagram identities remain exact strings and require valid account data",()=>{
  assert.deepEqual(parseAssignedAccounts([{id:"12345678901234567890",username:"test.store"}]),[{userId:"12345678901234567890",username:"test.store"}]);
  assert.throws(()=>parseAssignedAccounts([{id:99999999999999999999,username:"unsafe"}]));
  assert.throws(()=>parseAssignedAccounts([{id:"1",username:""}]));
  assert.throws(()=>parseAssignedAccounts(null));
});
test("mocked Unified Login exchanges code, debugs token, enumerates assigned assets (no real network)",async()=>{
  const oldFetch=globalThis.fetch;
  const vars:Record<string,string>={INSTAGRAM_APP_ID:appId,INSTAGRAM_LOGIN_CONFIG_ID:configId,INSTAGRAM_APP_SECRET:"test-only-secret",INSTAGRAM_REDIRECT_URI:redirect,INSTAGRAM_GRAPH_VERSION:"v27.0",WHATSAPP_TOKEN_ENCRYPTION_KEY:"a".repeat(64),INSTAGRAM_PUBLISH_ENABLED:"true",INSTAGRAM_UNIFIED_PUBLISH_ENABLED:"false"};
  const previous=Object.fromEntries(Object.keys(vars).map(key=>[key,process.env[key]]));
  Object.assign(process.env,vars);
  const seen:string[]=[];
  try {
    assert.equal(studioConfig().live,false); // the legacy live flag cannot activate Unified Login.
    globalThis.fetch=async(input,init)=>{
      const url=new URL(String(input));
      assert.equal(url.origin,"https://graph.facebook.com");
      seen.push(url.pathname);
      let data:any;
      switch(url.pathname){
        case "/v27.0/oauth/access_token":
          assert.equal(url.searchParams.get("code"),"test-code");data={access_token:"test-only-token"};break;
        case "/v27.0/debug_token":
          assert.equal(url.searchParams.get("input_token"),"test-only-token");data={data:debug};break;
        case "/v27.0/me":
          assert.equal(url.searchParams.get("fields"),"client_business_id");data={client_business_id:"101010"};break;
        case "/v27.0/me/assigned_instagram_accounts":
          assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer test-only-token");
          assert.ok(url.searchParams.get("appsecret_proof"));
          data=url.searchParams.get("after")==="cursor"?{data:[{id:"222",username:"shop2"}]}:
            {data:[{id:"111",username:"shop1"}],paging:{next:"https://ignored.invalid",cursors:{after:"cursor"}}};break;
        default: throw new Error("Unexpected API request");
      }
      return Response.json(data);
    };
    const result=await exchangeCode("test-code");
    assert.equal(result.expiresAt,null);
    assert.equal(result.clientBusinessId,"101010");
    assert.deepEqual(result.accounts,[{userId:"111",username:"shop1"},{userId:"222",username:"shop2"}]);
    assert.equal(seen.length,5);
  } finally {
    globalThis.fetch=oldFetch;
    for(const [key,value] of Object.entries(previous)) {if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
});
