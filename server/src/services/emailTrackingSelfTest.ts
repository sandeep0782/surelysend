import assert from "node:assert/strict";
import { signTracking, verifyTracking, safeTrackedUrl } from "./emailTrackingService.js";
import { allowsTenantRoute } from "../middleware/tenantRoutePolicy.js";
process.env.EMAIL_TRACKING_SIGNING_KEY = "a".repeat(64);
const org="a".repeat(24), recipient="b".repeat(24), link="c".repeat(24);
const token=signTracking("open",org,recipient);
assert.equal(String(verifyTracking(token,"open")?.organization),org);
assert.equal(verifyTracking(token,"click"),null);
assert.equal(verifyTracking(token.replace(recipient,link),"open"),null);
assert.equal(verifyTracking(signTracking("open",org,recipient,"0",Date.now()-1000),"open"),null);
assert.equal(safeTrackedUrl("javascript:alert(1)"),null);
assert.equal(safeTrackedUrl("https://user:pass@example.com"),null);
assert.equal(safeTrackedUrl("https://surelysend.com/api/email-unsubscribe/abc"),null);
assert.equal(safeTrackedUrl("https://example.com/item"),"https://example.com/item");
for(const role of ["viewer","campaign-manager","organization-admin"]){
 assert.equal(allowsTenantRoute("email",role,org,"GET","/admin/"+org+"/engagement/inbox"),true);
 assert.equal(allowsTenantRoute("email",role,org,"GET","/admin/"+recipient+"/engagement/inbox"),false);
 assert.equal(allowsTenantRoute("email",role,org,"POST","/admin/"+org+"/engagement/inbox/"+recipient+"/reply"),role!=="viewer");
 assert.equal(allowsTenantRoute("email",role,org,"PATCH","/admin/"+org+"/engagement/settings"),role==="organization-admin");
}
console.log("Tracking signatures, URL restrictions, tenant boundaries and role checks passed.");
