import { test } from "node:test";
import assert from "node:assert/strict";
import { allowsTenantRoute, type TenantModule } from "../src/middleware/tenantRoutePolicy.js";
const own="aaaaaaaaaaaaaaaaaaaaaaaa", other="bbbbbbbbbbbbbbbbbbbbbbbb", id="cccccccccccccccccccccccc";
const modules:TenantModule[]=["email","automation","directory","collections","integrations"];
for(const module of modules){
  test(module+": cross-tenant and global access denied for all tenant roles",()=>{
    for(const role of ["organization-admin","campaign-manager","viewer"]){
      for(const path of ["/admin/"+other,"/admin/"+other+"/campaigns","/global/customers","/admin/campaigns","/admin/template-library","/admin/"+own+"/%2e%2e","/admin/"+own+"/../"+other]){
        assert.equal(allowsTenantRoute(module,role,own,"GET",path),false,path);
      }
      assert.equal(allowsTenantRoute(module,role,null,"GET","/admin/"+own),false);
    }
    assert.equal(allowsTenantRoute(module,"super-admin",null,"PATCH","/admin/template-library/"+id+"/status"),true);
  });
}
const cases:[TenantModule,string,string,boolean][]=[
  ["email","GET","/campaigns",true],["email","GET","/campaigns/"+id+"/runs/"+id+"/recipients",true],
  ["email","POST","/campaigns/"+id+"/trigger",true],["email","POST","/campaigns/"+id+"/recipients/audience-selection",true],
  ["email","POST","/templates",true],["email","PATCH","/template-library/"+id+"/metadata",false],
  ["email","POST","/senders",false],["email","PATCH","/senders/"+id,false],
  ["email","GET","/template-library",true],["email","POST","/template-library/"+id+"/duplicate",false],
  ["email","POST","/media",true],["email","DELETE","/campaigns/"+id+"/recipients/"+id,true],
  ["automation","GET","",true],["automation","POST","/"+id+"/run",true],["automation","POST","/preview-schedule",true],
  ["directory","GET","/groups/"+id+"/members",true],["directory","POST","/customers/sync",true],["directory","POST","/preferences/suppress",true],
  ["directory","POST","/preferences/unsuppress",false],
  ["collections","GET","/"+id+"/products",true],["collections","POST","/preview",true],["collections","PATCH","/"+id,true],
  ["integrations","GET","",true],["integrations","GET","/"+id+"/products",true],
  ["integrations","GET","/"+id,false],["integrations","GET","/"+id+"/sync-logs",false],["integrations","POST","",false],
  ["integrations","POST","/"+id+"/test",false],["integrations","POST","/"+id+"/sync",false],
];
for(const [module,method,path,allowed] of cases){
  test(module+" "+method+" "+path,()=>{
    for(const role of ["organization-admin","campaign-manager"])assert.equal(allowsTenantRoute(module,role,own,method,"/admin/"+own+path),allowed);
    assert.equal(allowsTenantRoute(module,"viewer",own,method,"/admin/"+own+path),method==="GET"&&allowed);
    assert.equal(allowsTenantRoute(module,"super-admin",null,method,"/admin/"+own+path),true);
  });
}
