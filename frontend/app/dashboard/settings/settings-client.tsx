"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Plus, UserRound, QrCode, Mail, Package, LifeBuoy } from "lucide-react";
import { useWorkspaceUser } from "@/components/organization/workspace-context";
import CampaignPagination from "@/components/admin/campaign-pagination";
type Sender = {_id:string;name:string;fromEmail:string;verificationStatus:string;enabled:boolean};
type Member = {_id:string;name:string;email:string;role:string;status:string};
type Activity = {_id:string;actor?:{name:string};description:string;action:string;createdAt:string};
const field="h-10 w-full rounded-md border bg-white px-3 text-sm";
const base="/api/proxy/organization-workspace";
async function request<T>(path:string,init:RequestInit={}):Promise<T>{
  const response=await fetch(base+path,{...init,credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json",...init.headers}});
  const result=await response.json();
  if(!response.ok||!result.success)throw new Error(result.message||"Unable to complete request.");
  return result.data;
}
export default function SettingsPage(){
  const tenant=useWorkspaceUser();
  const isAdmin=tenant?.role==="organization-admin";
  const [tab,setTab]=useState<"settings"|"team"|"activity">("settings");
  const [senders,setSenders]=useState<Sender[]>([]);
  const [members,setMembers]=useState<Member[]>([]);
  const [activity,setActivity]=useState<Activity[]>([]);
  const [page,setPage]=useState(1);
  const [total,setTotal]=useState(0);
  const [version,setVersion]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [create,setCreate]=useState(false);
  const [form,setForm]=useState({name:"",email:"",password:"",role:"campaign-manager"});
  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [tab,page,version,isAdmin];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(()=>{
    const controller=new AbortController();
    const options={signal:controller.signal};
    const task=tab==="team"&&isAdmin
      ?request<{users:Member[];total:number}>("/team?page="+page,options).then(data=>{if(!controller.signal.aborted){setMembers(data.users);setTotal(data.total);}})
      :tab==="activity"&&isAdmin
      ?request<Activity[]>("/activity",options).then(rows=>{if(!controller.signal.aborted)setActivity(rows);})
      :request<{senders:Sender[]}>("/settings",options).then(data=>{if(!controller.signal.aborted)setSenders(data.senders);});
    task.catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[tab,page,version,isAdmin]);
  async function add(e:FormEvent){e.preventDefault();if(!isAdmin||busy)return;setBusy(true);setError("");setNotice("");
    try{await request("/team",{method:"POST",body:JSON.stringify(form)});setForm({name:"",email:"",password:"",role:"campaign-manager"});setCreate(false);setPage(1);setVersion(v=>v+1);setNotice("Account created inactive. Activate it when ready.");}catch(e){setError(e instanceof Error?e.message:"Unable to create account.");}finally{setBusy(false);}
  }
  async function change(member:Member,changes:{role?:string;status?:string}){if(!isAdmin||busy||!window.confirm("Apply this access change for "+member.name+"?"))return;setBusy(true);setError("");setNotice("");
    try{await request("/team/"+member._id,{method:"PATCH",body:JSON.stringify(changes)});setNotice("Team access updated.");setVersion(v=>v+1);}catch(e){setError(e instanceof Error?e.message:"Unable to update account.");}finally{setBusy(false);}
  }
  return <div className="space-y-5 ss-admin-page">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Settings</h1><p className="mt-1 text-sm text-gray-500">Manage your workspace, communication accounts and access.</p></div><div className="flex gap-2"><button className="ss-campaign-refresh" onClick={()=>setVersion(v=>v+1)} disabled={loading}><RefreshCw size={16}/> Refresh</button>{tab==="team"&&isAdmin&&<button className="ss-campaign-create" onClick={()=>setCreate(v=>!v)}><Plus size={16}/> Add User</button>}</div></div>
    <nav className="flex items-center gap-1 border-b border-gray-200">{(["settings",...(isAdmin?["team","activity"]:[])] as ("settings"|"team"|"activity")[]).map(item=><button key={item} type="button" aria-pressed={tab===item} onClick={()=>{setTab(item);setCreate(false);setNotice("");}} className={"border-b-2 px-4 py-3 text-sm font-medium "+(tab===item?"border-[#00A878] text-[#00A878]":"border-transparent text-gray-500 hover:text-gray-900")}>{item==="settings"?"General":item==="team"?"Team":"Activity"}</button>)}</nav>
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
    {tab==="settings"&&<>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/dashboard/profile" className="flex items-center gap-3 rounded-lg border p-4 hover:bg-emerald-50"><UserRound className="text-emerald-600"/><div><p className="font-medium">My Profile</p><p className="text-xs text-gray-500">Account information</p></div></Link>
        {isAdmin&&<Link href="/dashboard/whatsapp-connections" className="flex items-center gap-3 rounded-lg border p-4 hover:bg-emerald-50"><QrCode className="text-emerald-600"/><div><p className="font-medium">WhatsApp Connections</p><p className="text-xs text-gray-500">Manage QR connections</p></div></Link>}
        <Link href="/dashboard/product-catalog" className="flex items-center gap-3 rounded-lg border p-4 hover:bg-emerald-50"><Package className="text-emerald-600"/><div><p className="font-medium">Product Catalog</p><p className="text-xs text-gray-500">View connected catalogs</p></div></Link>
        <Link href="/dashboard/support/tickets" className="flex items-center gap-3 rounded-lg border p-4 hover:bg-emerald-50"><LifeBuoy className="text-emerald-600"/><div><p className="font-medium">Support</p><p className="text-xs text-gray-500">Request integrations or account changes</p></div></Link>
      </div>
      <div className="overflow-hidden rounded-lg border"><h2 className="flex items-center gap-2 border-b p-4 font-semibold"><Mail size={18}/> Email Senders</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-gray-50"><tr>{["Sender","Email","Verification","Status"].map(s=><th key={s} className="px-4 py-3">{s}</th>)}</tr></thead><tbody>{senders.map(s=><tr key={s._id} className="border-t"><td className="px-4 py-3">{s.name}</td><td className="px-4 py-3">{s.fromEmail}</td><td className="px-4 py-3 capitalize">{s.verificationStatus}</td><td className="px-4 py-3">{s.enabled?"Enabled":"Disabled"}</td></tr>)}</tbody></table></div>{!senders.length&&<p className="p-4 text-sm text-gray-500">{loading?"Loading…":"No email senders configured."}</p>}<p className="border-t p-4 text-sm text-gray-500">Sender credentials, live delivery policy and website integration provisioning are managed by SurelySend administration.</p></div>
    </>}
    {tab==="team"&&isAdmin&&<>
      {create&&<form onSubmit={add} className="space-y-3 rounded-lg border p-4"><div className="grid gap-3 sm:grid-cols-2">{(["name","email","password"] as const).map(key=><label key={key} className="space-y-1 text-sm capitalize">{key}<input className={field} required type={key==="password"?"password":key==="email"?"email":"text"} minLength={key==="password"?12:undefined} maxLength={key==="password"?128:254} value={form[key]} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}/></label>)}<label className="space-y-1 text-sm">Role<select className={field} value={form.role} onChange={e=>setForm(v=>({...v,role:e.target.value}))}><option value="campaign-manager">Campaign Manager</option><option value="viewer">Viewer</option></select></label></div><div className="flex justify-end gap-2"><button type="button" className="ss-campaign-refresh" onClick={()=>{setCreate(false);setForm(v=>({...v,password:""}));}}>Cancel</button><button className="ss-campaign-create" disabled={busy}>Create inactive account</button></div></form>}
      <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="bg-gray-50"><tr>{["Name","Email","Role","Status","Actions"].map(s=><th key={s} className="px-4 py-3">{s}</th>)}</tr></thead><tbody>{members.map(m=><tr key={m._id} className="border-t"><td className="px-4 py-3 font-medium">{m.name}</td><td className="px-4 py-3">{m.email}</td><td className="px-4 py-3">{m.role==="organization-admin"?"Organization Admin":<select aria-label={"Role for "+m.name} className={field} disabled={busy} value={m.role} onChange={e=>void change(m,{role:e.target.value})}><option value="campaign-manager">Campaign Manager</option><option value="viewer">Viewer</option></select>}</td><td className="px-4 py-3 capitalize">{m.status}</td><td className="px-4 py-3">{m.role==="organization-admin"?"Protected":<button disabled={busy} className="ss-campaign-refresh" onClick={()=>void change(m,{status:m.status==="active"?"suspended":"active"})}>{m.status==="active"?"Suspend":"Activate"}</button>}</td></tr>)}</tbody></table>{!members.length&&<p className="p-4 text-sm text-gray-500">{loading?"Loading…":"No team members."}</p>}</div>
      <CampaignPagination page={page} total={total} size={25} loading={loading} onChange={setPage}/>
    </>}
 {tab==="activity"&&isAdmin&&<div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="bg-gray-50"><tr>{["Time (IST)","Actor","Action","Details"].map(s=><th key={s} className="px-4 py-3">{s}</th>)}</tr></thead><tbody>{activity.map(a=><tr key={a._id} className="border-t"><td className="px-4 py-3">{new Date(a.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td className="px-4 py-3">{a.actor?.name||"Unknown"}</td><td className="px-4 py-3">{a.action}</td><td className="px-4 py-3">{a.description}</td></tr>)}</tbody></table>{!activity.length&&<p className="p-4 text-sm text-gray-500">{loading?"Loading…":"No recorded workspace activity."}</p>}</div>}
  </div>
}
