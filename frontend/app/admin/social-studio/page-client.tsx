"use client";

import PreviewImage from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Camera, Sparkles, CalendarClock, RefreshCw, ImagePlus, Link2 } from "lucide-react";

type Config = { oauthConfigured:boolean; mediaConfigured:boolean; liveEnabled:boolean; aiConfigured:boolean; csrf:string; callbackOrigin:string; organizations:{_id:string;name:string}[] };
type Account = { _id:string; username:string; active:boolean; eligible:boolean; provider:string; expiresAt:string|null };
type Grant = {organizationId:string;grant:string;accounts:{userId:string;username:string}[]};
type Post = { _id:string; eligible:boolean; account:string; caption:string; status:string; scheduledAt:string|null; attempts:number; lastError:string; permalink:string; mediaId:string; publishedAt:string|null; createdAt:string };

const card = "rounded-xl border border-slate-200 bg-white p-5";
const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const ist = (value:string|null) => value ? new Date(value).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}) : "—";
function message(error:unknown) { return error instanceof Error ? error.message : "Request failed."; }
async function api<T>(path:string, body?:Record<string,unknown>, csrf?:string):Promise<T> {
  const res = await fetch("/api/proxy/instagram-studio"+path,{credentials:"same-origin",cache:"no-store",
    ...(body ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,csrf})}: {})});
  const result = await res.json().catch(()=>null);
  if (!res.ok || !result?.success) throw new Error(result?.message || "Social Studio request failed.");
  return result.data as T;
}
function jpeg(canvas:HTMLCanvasElement) {
  for (const quality of [.92,.85,.75,.65,.5,.35]) {
    const result = canvas.toDataURL("image/jpeg",quality);
    if (result.split(",")[1].length <= 880000) return result;
  }
  throw new Error("The image is too complex. Try a smaller image.");
}
function canvasContext() {
  const canvas=document.createElement("canvas"); canvas.width=1080; canvas.height=1350;
  const ctx=canvas.getContext("2d");
  if (!ctx) throw new Error("Image creation is not supported by this browser.");
  ctx.fillStyle="#f7f3eb"; ctx.fillRect(0,0,1080,1350);
  return {canvas,ctx};
}
async function preparePhoto(file:File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>20*1024*1024) throw new Error("Choose a JPG, PNG or WebP under 20 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const {canvas,ctx}=canvasContext();
    const scale=Math.min(1080/bitmap.width,1350/bitmap.height);
    const w=bitmap.width*scale,h=bitmap.height*scale;
    ctx.drawImage(bitmap,(1080-w)/2,(1350-h)/2,w,h);
    return jpeg(canvas);
  } finally { bitmap.close(); }
}
function lines(ctx:CanvasRenderingContext2D,text:string,maxWidth:number) {
  const result:string[]=[]; let line="";
  for (const word of text.trim().split(/\s+/)) {
    // Break unusually long unbroken words as well.
    for (const part of (word.match(/.{1,16}/gu)||[])) {
      const next=line ? line+" "+part : part;
      if (ctx.measureText(next).width>maxWidth && line) { result.push(line); line=part; }
      else line=next;
    }
  }
  if (line) result.push(line);
  return result;
}
function graphic(brand:string,headline:string,theme:string) {
  if (!brand.trim() || !headline.trim()) throw new Error("Enter your brand and headline.");
  const {canvas,ctx}=canvasContext();
  const palette=theme==="ink"?{bg:"#19252e",ink:"#f9f2e5",accent:"#e8b873"}:theme==="rose"?{bg:"#fae9e6",ink:"#572b3c",accent:"#ae556f"}:{bg:"#e8efe7",ink:"#123b2d",accent:"#729582"};
  ctx.fillStyle=palette.bg;ctx.fillRect(0,0,1080,1350);
  ctx.strokeStyle=palette.accent;ctx.lineWidth=3;ctx.strokeRect(52,52,976,1246);
  ctx.fillStyle=palette.ink;ctx.font="600 42px sans-serif";ctx.textAlign="center";
  ctx.fillText(brand.trim().slice(0,40),540,173,860);
  ctx.fillStyle=palette.accent;ctx.fillRect(470,225,140,4);
  ctx.fillStyle=palette.ink;ctx.font="bold 90px Georgia, serif";
  const text=lines(ctx,headline,850);
  if(text.length>6) throw new Error("Shorten the headline to fit the design.");
  text.forEach((line,i)=>ctx.fillText(line,540,685-((text.length-1)*104)/2+i*104,850));
  ctx.strokeStyle=palette.accent;ctx.beginPath();ctx.arc(540,1190,34,0,Math.PI*2);ctx.stroke();
  return jpeg(canvas);
}
function Workspace({config,org}:{config:Config;org:string}) {
  const [accounts,setAccounts]=useState<Account[]>([]), [posts,setPosts]=useState<Post[]>([]);
  const [selected,setSelected]=useState(""), [caption,setCaption]=useState(""), [brief,setBrief]=useState(""), [language,setLanguage]=useState("English");
  const [brand,setBrand]=useState(""), [headline,setHeadline]=useState(""), [theme,setTheme]=useState("green"), [image,setImage]=useState("");
  const [error,setError]=useState(""), [notice,setNotice]=useState(""), [busy,setBusy]=useState(false);
  const [scheduleId,setScheduleId]=useState(""),[when,setWhen]=useState("");
  const [preview,setPreview]=useState<{_id:string;caption:string;imageBase64:string}|null>(null);
  const requestKey=useRef("");
  const prefix="/"+encodeURIComponent(org);
  const reload=useCallback(async()=>{
    const [a,p]=await Promise.all([api<Account[]>(prefix+"/accounts"),api<Post[]>(prefix+"/posts")]);
    setAccounts(a);setPosts(p);
    setSelected(current=>a.some(x=>x._id===current&&x.eligible)?current:a.filter(x=>x.eligible).length===1?a.find(x=>x.eligible)!._id:"");
  },[prefix]);
  useEffect(()=>{let mounted=true; const run=()=>reload().catch(e=>{if(mounted)setError(message(e));}); void run();
    const timer=setInterval(run,15000);return()=>{mounted=false;clearInterval(timer);};
  },[reload]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(message(e));}finally{setBusy(false);}};
  const mutate=<T,>(path:string,body:Record<string,unknown>)=>api<T>(prefix+path,body,config.csrf);
  const active=accounts.filter(a=>a.eligible);
  const origin = useSyncExternalStore(subscribeOrigin, readOrigin, serverOrigin);
  const callbackMatches = origin !== "" && config.callbackOrigin === origin;
  const name=(id:string)=>accounts.find(a=>a._id===id)?.username||"Unknown account";
  const target=posts.find(p=>p._id===scheduleId);
  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [prefix,scheduleId];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setPreview(null);
  }
  useEffect(()=>{
    if(!scheduleId)return;
    let current=true;
    void api<{_id:string;caption:string;imageBase64:string}>(prefix+"/posts/"+scheduleId+"/preview").then(p=>{if(current)setPreview(p);}).catch(e=>{if(current)setError(message(e));});
    return ()=>{current=false;};
  },[prefix,scheduleId]);
  const resetKey=()=>{requestKey.current="";};
  const changeImage=(value:string)=>{setImage(value);resetKey();};
  return <div className="space-y-5">
    {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice&&<div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</div>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[["Connected accounts",active.length],["Waiting",posts.filter(p=>p.status==="scheduled").length],["Published",posts.filter(p=>p.status==="published").length],["Needs review",posts.filter(p=>["uncertain","failed"].includes(p.status)).length]].map(([label,value])=><div key={label} className={card}><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></div>)}
    </div>
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Instagram accounts</h2><p className="mt-1 text-sm text-slate-500">Connect a professional account through Meta.</p></div>
      <button className={primary} disabled={busy||!config.oauthConfigured||!callbackMatches} onClick={()=>void run(async()=>{const data=await mutate<{url:string}>("/oauth/start",{}); const url=new URL(data.url);if(url.origin!=="https://www.facebook.com" || url.pathname!=="/dialog/oauth")throw new Error("Invalid authorization URL");window.location.assign(url.toString());})}><Link2 size={16}/> Connect Instagram</button></div>
      {!config.oauthConfigured&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Meta app ID, Unified Login configuration ID, secret, redirect URI, API version and encryption configuration are required.</p>}
      {config.oauthConfigured&&!callbackMatches&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Sign in at {config.callbackOrigin} to connect Instagram. The registered callback must return to the same environment.</p>}
      {accounts.length===0?<p className="mt-3 text-sm text-slate-500">No accounts connected.</p>:<div className="divide-y divide-slate-100">{accounts.map(a=><div key={a._id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">@{a.username}</p><p className="text-xs text-slate-500">{!a.active?"Disconnected":!a.eligible?"Reconnect required":"Authorized via Unified Login"} · {a.provider!=="unified"?"Legacy connection":a.expiresAt?"Authorization valid until "+ist(a.expiresAt)+" IST":"No fixed token expiry"}</p></div>{a.active&&<button className={secondary} disabled={busy} onClick={()=>{if(window.confirm("Disconnect @"+a.username+"?"))void run(async()=>{await mutate("/accounts/"+a._id+"/disconnect",{});await reload();});}}>Disconnect locally</button>}</div>)}</div>}
    </section>
    <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
      <section className={card+" space-y-4"}>
        <div><h2 className="font-semibold">Create a post</h2><p className="mt-1 text-sm text-slate-500">Upload a photo or make a simple branded graphic. Review the caption before scheduling.</p></div>
        <label className="block text-sm font-medium">Publish to<select className={input+" mt-1"} value={selected} onChange={e=>{setSelected(e.target.value);resetKey();}}><option value="">Select account</option>{active.map(a=><option key={a._id} value={a._id}>@{a.username}</option>)}</select></label>
        <div className="rounded-lg border border-slate-200 p-4 space-y-3"><p className="flex items-center gap-2 text-sm font-semibold"><ImagePlus size={17}/> Image</p>
          <input aria-label="Upload photograph" className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-900" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void run(async()=>changeImage(await preparePhoto(f)));e.target.value="";}}/>
          <p className="text-xs text-slate-500">Or generate a 1080 × 1350 branded text design.</p>
          <div className="grid gap-2 sm:grid-cols-2"><input aria-label="Brand name" value={brand} maxLength={40} className={input} placeholder="Brand name" onChange={e=>setBrand(e.target.value)}/><select aria-label="Design color" className={input} value={theme} onChange={e=>setTheme(e.target.value)}><option value="green">Sage green</option><option value="rose">Soft rose</option><option value="ink">Midnight gold</option></select></div>
          <input aria-label="Graphic headline" value={headline} maxLength={110} className={input} placeholder="Headline for your creative" onChange={e=>setHeadline(e.target.value)}/>
          <button className={secondary} disabled={busy} onClick={()=>void run(async()=>changeImage(graphic(brand,headline,theme)))}>Create graphic</button>
        </div>
        <div className="rounded-lg border border-slate-200 p-4 space-y-3"><p className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={17} className="text-emerald-700"/> AI caption & hashtags</p>
          <textarea aria-label="Content brief" maxLength={1500} rows={3} value={brief} className={input} placeholder="Describe the product, audience, offer or topic…" onChange={e=>setBrief(e.target.value)}/>
          <div className="flex flex-wrap gap-2"><select aria-label="Caption language" className="rounded-lg border border-slate-200 px-3 text-sm" value={language} onChange={e=>setLanguage(e.target.value)}>{["English","Hindi","Hinglish","Gujarati"].map(l=><option key={l}>{l}</option>)}</select>
          <button className={secondary} disabled={busy||!config.aiConfigured||!brief.trim()} onClick={()=>void run(async()=>{setCaption((await mutate<{caption:string}>("/caption",{brief,language})).caption);resetKey();})}><Sparkles size={16}/> Generate caption</button></div>
        </div>
        <label className="block text-sm font-medium">Caption <span className="float-right text-xs text-slate-500">{caption.length}/2200</span><textarea className={input+" mt-1"} rows={5} maxLength={2200} value={caption} onChange={e=>{setCaption(e.target.value);resetKey();}}/></label>
        <button className={primary} disabled={busy||!selected||!image} onClick={()=>void run(async()=>{requestKey.current ||= crypto.randomUUID();const result=await mutate<{_id:string}>("/posts",{accountId:selected,caption,imageBase64:image.split(",")[1],requestId:requestKey.current});resetKey();setCaption("");setImage("");await reload();setScheduleId(result._id);setNotice("Draft saved. Choose a publishing time below.");})}>Save draft</button>
      </section>
      <section className={card+" self-start"}>
        <h2 className="mb-4 font-semibold">Post preview</h2>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="flex items-center gap-3 p-3"><div className="flex size-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-900"><Camera size={20}/></div><span className="text-sm font-medium">{selected?"@"+name(selected):"Instagram account"}</span></div>
          {image?<PreviewImage unoptimized width={800} height={1000} style={{ width: "100%", height: "auto" }} src={image} alt="Generated Instagram post preview" className="aspect-[4/5] w-full object-contain"/>:<div className="flex aspect-[4/5] items-center justify-center bg-slate-50 text-sm text-slate-400">Your creative appears here</div>}
          <div className="min-h-16 whitespace-pre-wrap break-words p-4 text-sm text-slate-700">{caption||"Your caption will appear here."}</div>
        </div>
      </section>
    </div>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Publishing queue & history</h2><p className="mt-1 text-sm text-slate-500">Times shown in IST. Latest 100 posts for the selected organization.</p></div><button className={secondary} disabled={busy} onClick={()=>void run(reload)}><RefreshCw size={15}/> Refresh</button></div>
      {!config.liveEnabled&&<p className="my-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Live publishing is off. You can create drafts; scheduling requires verified server configuration and the live switch.</p>}
      {target&&<div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3"><p className="font-medium">Schedule for @{name(target.account)}</p>
        {preview?._id===target._id?<div className="flex flex-wrap gap-4"><PreviewImage unoptimized width={0} height={0} style={{ width: "8rem", height: "auto" }} className="w-32 rounded-lg border border-emerald-200" alt="Saved creative to be published" src={"data:image/jpeg;base64,"+preview.imageBase64}/><p className="max-w-lg whitespace-pre-wrap break-words text-sm">{preview.caption}</p></div>:<p className="text-sm">Loading saved creative for review…</p>}
        <label className="block text-sm">Publishing date & time (IST)<input className={input+" mt-1"} type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label>
        <div className="flex gap-2"><button className={primary} disabled={busy||!when||!config.liveEnabled||preview?._id!==target._id} onClick={()=>void run(async()=>{const date=new Date(when+":00+05:30");if(!Number.isFinite(date.getTime()))throw new Error("Choose a valid date.");if(!window.confirm("Publish this post to @"+name(target.account)+" on "+ist(date.toISOString())+" IST?"))return;await mutate("/posts/"+target._id+"/schedule",{scheduledAt:date.toISOString(),confirm:true});setScheduleId("");setWhen("");await reload();setNotice("Post scheduled. Keep the SurelySend server running.");})}><CalendarClock size={16}/> Confirm schedule</button><button className={secondary} onClick={()=>setScheduleId("")}>Close</button></div>
      </div>}
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[660px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr>{["Account / post","Status","Scheduled (IST)","Attempts","Actions"].map(h=><th key={h} className="px-2 py-3 font-medium">{h}</th>)}</tr></thead><tbody>{posts.map(p=><tr key={p._id} className="border-b border-slate-100 align-top"><td className="max-w-[280px] px-2 py-3"><p className="font-medium">@{name(p.account)}</p><p className="mt-1 line-clamp-2 break-words text-xs text-slate-500">{p.caption||"Image post"}</p>{p.lastError&&<p className="mt-1 text-xs text-amber-800">{p.lastError}</p>}{!p.eligible&&<p className="text-xs text-slate-500">Earlier login configuration — not eligible for publishing.</p>}</td><td className="px-2 py-3"><span className={"rounded-full px-2 py-1 text-xs "+(p.status==="published"?"bg-emerald-100 text-emerald-900":["failed","uncertain"].includes(p.status)?"bg-amber-100 text-amber-900":"bg-slate-100 text-slate-700")}>{p.status}</span></td><td className="px-2 py-3 whitespace-nowrap">{ist(p.scheduledAt)}</td><td className="px-2 py-3">{p.attempts}</td><td className="px-2 py-3"><div className="flex flex-wrap gap-2">
        {p.eligible&&["draft","failed","cancelled"].includes(p.status)&&<button className={secondary} disabled={busy||!config.liveEnabled} onClick={()=>{setScheduleId(p._id);setWhen("");}}>Schedule</button>}
        {p.status==="scheduled"&&<button className={secondary} disabled={busy} onClick={()=>void run(async()=>{await mutate("/posts/"+p._id+"/cancel",{});await reload();})}>Cancel</button>}
        {p.eligible&&p.status==="uncertain"&&<button className={secondary} disabled={busy} onClick={()=>void run(async()=>{await mutate("/posts/"+p._id+"/reconcile",{});await reload();setNotice("Meta confirmed publication.");})}>Check outcome</button>}
        {p.permalink&&<a className={secondary} href={p.permalink} target="_blank" rel="noopener noreferrer">View post</a>}
      </div></td></tr>)}</tbody></table>{!posts.length&&<p className="py-8 text-center text-sm text-slate-500">No posts yet.</p>}</div>
    </section>
  </div>;
}
function subscribeOrigin() { return () => {}; }
const readOrigin = () => window.location.origin;
const serverOrigin = () => "";

export default function SocialStudio() {
  const [config,setConfig]=useState<Config|null>(null),[org,setOrg]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const callbackHandled=useRef(false);
  const [pendingGrant,setPendingGrant]=useState<Grant|null>(null);
  const [choice,setChoice]=useState(""),[connectBusy,setConnectBusy]=useState(false),[revision,setRevision]=useState(0);
  useEffect(()=>{void api<Config>("/config").then(c=>{
    setConfig(c);if(c.organizations.length===1)setOrg(c.organizations[0]._id);
    if(callbackHandled.current)return;callbackHandled.current=true;
    const params=new URLSearchParams(window.location.search);
    if(params.has("code")||params.has("error")) {
      const code=params.get("code"),state=params.get("state");
      window.history.replaceState(null,"",window.location.pathname);
      if(!code||!state){setError("Instagram authorization was declined or incomplete.");return;}
      void api<Grant>("/oauth/complete",{code,state},c.csrf).then(data=>{
        setOrg(data.organizationId);setPendingGrant(data);setChoice(data.accounts.length===1?data.accounts[0].userId:"");
        setNotice("Meta authorization verified. Select the account to connect.");
      }).catch(e=>setError(message(e)));
    }
  }).catch(e=>setError(message(e)));},[]);
  return <main className="mx-auto max-w-[1400px] space-y-5 text-slate-900">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-100 p-2.5 text-emerald-800"><Camera size={26}/></span><h1 className="text-2xl font-bold tracking-tight">Social Studio</h1></div><p className="mt-2 text-sm text-slate-500">Create and schedule Instagram posts for your business.</p></div><div className="min-w-[220px]"><label className="text-xs font-semibold text-slate-500">Organization<select className={input+" mt-1"} value={org} onChange={e=>setOrg(e.target.value)}><option value="">Choose organization</option>{config?.organizations.map(o=><option key={o._id} value={o._id}>{o.name}</option>)}</select></label></div></header>
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {pendingGrant&&config&&<div className={card+" border-emerald-300 space-y-3"}>
      <h2 className="font-semibold">Choose Instagram account</h2>
      <p className="text-sm text-slate-600">Connect one of the accounts Meta authorized to {config.organizations.find(o=>o._id===pendingGrant.organizationId)?.name||"the selected organization"}. To add another, connect again.</p>
      <select aria-label="Authorized Instagram account" className={input} value={choice} onChange={e=>setChoice(e.target.value)}><option value="">Select Instagram account</option>{pendingGrant.accounts.map(a=><option value={a.userId} key={a.userId}>@{a.username}</option>)}</select>
      <div className="flex gap-2"><button className={primary} disabled={connectBusy||!choice} onClick={()=>{setConnectBusy(true);setError("");void api<{organizationId:string;username:string}>("/oauth/choose",{grant:pendingGrant.grant,userId:choice},config.csrf).then(data=>{setOrg(data.organizationId);setPendingGrant(null);setNotice("Instagram connected: @"+data.username);setRevision(n=>n+1);}).catch(e=>{setError(message(e));setPendingGrant(null);setNotice("");}).finally(()=>setConnectBusy(false));}}>Connect selected account</button><button className={secondary} disabled={connectBusy} onClick={()=>{setPendingGrant(null);setNotice("");}}>Cancel</button></div>
    </div>}
    {config&&org?<Workspace key={org+":"+revision} config={config} org={org}/>:<div className={card+" py-12 text-center text-sm text-slate-500"}>{config?"Select an active organization to begin.":"Loading Social Studio…"}</div>}
  </main>;
}
