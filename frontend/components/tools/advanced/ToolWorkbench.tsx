"use client";

import PreviewImage from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Copy, RotateCcw, Sparkles, FileCheck, ChevronUp, ChevronDown } from "lucide-react";
import type { Tool, Values, Result } from "@/lib/advanced-tool-types";
import { runTool, phoneLink } from "@/lib/advanced-tool-engine";
import { fileSize, imagePreview, pdfPreview, runImage, runImagesToPdf, runPdf, type FileOutput } from "./file-engine";

const field="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";
const pane="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";
const defaultValues=(tool:Tool)=>Object.fromEntries(tool.fields.map(f=>[f.key,f.default]));

function regexTest(v:Values):Promise<Result>{
 if(v.text.length>100000||v.pattern.length>2000||!v.pattern||!/^[gimsuy]*$/.test(v.flags)||new Set(v.flags).size!==v.flags.length)return Promise.reject(new Error("Enter a pattern (max 2,000 chars), supported unique flags and up to 100,000 characters of test text."));
 return new Promise((resolve,reject)=>{
  // Worker source is fixed code. User patterns are passed as data, never executed as JS.
  const source=`self.onmessage=e=>{try{const {pattern,flags,text}=e.data;const r=new RegExp(pattern,flags);const rows=[["Index","Match","Capture groups"]];let count=0;let m;while((m=r.exec(text))!==null && count<500){rows.push([String(m.index),m[0].slice(0,500),JSON.stringify(m.slice(1)).slice(0,1000)]);count++;if(!r.global&&!r.sticky)break;if(m[0]===""){const cp=text.codePointAt(r.lastIndex);r.lastIndex+=r.unicode&&cp>65535?2:1;}}self.postMessage({metrics:[["Matches shown",String(count)]],table:rows,notice:count===500?"Capped at 500 matches.":"Regex evaluated in an isolated worker."});}catch(err){self.postMessage({error:err.message});}};`;
  const u=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));let w:Worker;
  try{w=new Worker(u)}catch(e){URL.revokeObjectURL(u);reject(e);return}
  const done=()=>{clearTimeout(timer);w.terminate();URL.revokeObjectURL(u)};
  const timer=window.setTimeout(()=>{done();reject(new Error("Regex exceeded the time limit. Simplify the pattern."))},1500);
  w.onmessage=e=>{done();if(e.data.error)reject(new Error(e.data.error));else resolve(e.data)};
  w.onerror=()=>{done();reject(new Error("Regex worker could not execute."))};
  w.postMessage({text:v.text,pattern:v.pattern,flags:v.flags});
 });
}
const pageHtml=(safe:string)=>`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>html{color-scheme:light}body{font:15px/1.55 system-ui,sans-serif;color:#17212b;background:#fff;margin:20px;overflow-wrap:anywhere}pre{white-space:pre-wrap;background:#f1f5f9;padding:10px}code{font-family:monospace}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left}blockquote{border-left:3px solid #94a3b8;padding-left:12px;margin-left:0}@page{margin:15mm}@media print{body{margin:0}}</style></head><body>${safe}</body></html>`;
async function renderPreview(slug:string,text:string){
 if(text.length>100000)return Promise.reject(new Error("Limit markup to 100,000 characters."));
 const {default:DOMPurify}=await import("dompurify");
 let html=text;
 if(slug==="markdown-previewer"){const {marked}=await import("marked");html=await marked.parse(text,{async:false})}
 const safe=DOMPurify.sanitize(html,{ALLOWED_TAGS:["p","div","span","strong","b","i","em","s","del","u","small","br","hr","h1","h2","h3","h4","h5","h6","ul","ol","li","blockquote","pre","code","table","thead","tbody","tfoot","tr","th","td","caption","sup","sub","dl","dt","dd"],ALLOWED_ATTR:["colspan","rowspan"],ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,FORBID_TAGS:["script","style","img","svg","math","iframe","form","object","embed","link","meta"]});
 return {preview:safe,output:safe,ext:"html",notice:"Safe static fragment; links, scripts, images, custom styles and interactive content are removed."} as Result;
}
async function generateQr(slug:string,v:Values):Promise<FileOutput>{
 const text=slug==="whatsapp-qr-code-generator"?phoneLink(v.phone,v.text):v.text;
 if(!text.trim()||new TextEncoder().encode(text).length>1800)return Promise.reject(new Error("Enter 1–1,800 bytes. High error correction may have a lower capacity."));
 const size=Number(v.size);if(!Number.isInteger(size)||size<128||size>1200)return Promise.reject(new Error("Size must be a whole number from 128 to 1,200 pixels."));
 const QR=await import("qrcode"),c=document.createElement("canvas");
 await QR.toCanvas(c,text,{width:size,margin:4,errorCorrectionLevel:v.correction as "L"|"M"|"Q"|"H",color:{dark:"#000000",light:"#FFFFFF"}});
 const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error("PNG encoding failed.")),"image/png"));
 return {blob,preview:blob,name:"surelysend-"+slug+".png",message:"Static QR code generated. Scan to confirm before sharing.",details:[["Image size",c.width+" × "+c.height+" px"],["Payload",text]]};
}
function downloadText(value:string,ext:string,slug:string){const blob=new Blob([value],{type:"text/plain;charset=utf-8"});const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download="surelysend-"+slug+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}

export default function ToolWorkbench({tool}:{tool:Tool}){
 const [values,setValues]=useState<Values>(()=>defaultValues(tool));
 const [files,setFiles]=useState<File[]>([]);
 const [result,setResult]=useState<Result|null>(null);
 const [fileResult,setFileResult]=useState<FileOutput|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [copyNotice,setCopyNotice]=useState("");
 const [source,setSource]=useState<{url:string;width:number;height:number;pages?:number}|null>(null);
 const [outUrl,setOutUrl]=useState("");
 const [previewUrl,setPreviewUrl]=useState("");
 const [secondaryUrl,setSecondaryUrl]=useState("");
 const inputRef=useRef<HTMLInputElement>(null);
 const generation=useRef(0);
 const fileMode=tool.mode==="image"||tool.mode==="pdf"||tool.mode==="images-to-pdf";
 const multiple=tool.mode==="images-to-pdf";
 useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);
 useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
 useEffect(() => () => { if (secondaryUrl) URL.revokeObjectURL(secondaryUrl); }, [secondaryUrl]);
 function showFileResult(value: FileOutput) {
  const urls=[value.blob,value.preview,value.secondary?.blob].map(b=>b?URL.createObjectURL(b):"");
  setFileResult(value);
  setOutUrl(urls[0]);setPreviewUrl(urls[1]);setSecondaryUrl(urls[2]);
 }
 const countdownActive = Boolean(result);
 useEffect(()=>{
  if(tool.slug!=="countdown-calculator"||!countdownActive)return;
  const t=setInterval(()=>{try{setResult(runTool(tool.slug,values));}catch{}},1000);
  return()=>clearInterval(t);
 // Running timer uses the currently calculated values; field changes clear the result.
 },[tool.slug,values,countdownActive]);
 // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [files,tool.mode,tool.slug,multiple];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    setSource(null);
  }
  useEffect(()=>{
  let active=true;let current="";

  if(!files.length||multiple||tool.mode==="pdf"&&tool.slug!=="snapdeal-label-cropper")return;
  if(tool.mode==="image"&&tool.slug==="image-to-base64")return;
  const fn=tool.mode==="pdf"?pdfPreview:imagePreview;
  fn(files[0]).then(p=>{
    if(!active)return;current=URL.createObjectURL(p.blob);setSource({url:current,width:p.width,height:p.height,...("pages" in p?{pages: Number(p.pages)}:{})});
  }).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to open preview.")});
  return()=>{active=false;if(current)URL.revokeObjectURL(current)};
 },[files,tool.mode,tool.slug,multiple]);
 function clearResult(){setResult(null);setFileResult(null);setOutUrl("");setPreviewUrl("");setSecondaryUrl("");setError("");setCopyNotice("")}
 function change(k:string,v:string){setValues(old=>({...old,[k]:v}));clearResult()}
 function select(selected:FileList|null){
  if(busy||!selected)return;clearResult();
  const list=Array.from(selected);
  if(!list.length){setFiles([]);return}
  if(list.length>(multiple?50:1)||list.reduce((s,f)=>s+f.size,0)>100*1024*1024){setError("Select up to "+(multiple?"50 files":"one file")+" and 100 MB total.");setFiles([]);return}
  setFiles(list);
 }
 function move(i:number,step:number){if(busy)return;setFiles(old=>{const a=[...old];[a[i],a[i+step]]=[a[i+step],a[i]];return a});clearResult()}
 function reset(){generation.current++;setBusy(false);setValues(defaultValues(tool));setFiles([]);setSource(null);if(inputRef.current)inputRef.current.value="";clearResult()}
 async function run(){
  if(busy)return;const id=++generation.current;clearResult();setBusy(true);
  try{
   if(tool.mode==="qr"){const fr=await generateQr(tool.slug,values);if(id===generation.current)showFileResult(fr)}
   else if(tool.mode==="preview"){const r=await renderPreview(tool.slug,values.text);if(id===generation.current)setResult(r)}
   else if(fileMode){const fr=await (tool.mode==="pdf"?runPdf(tool.slug,files,values):tool.mode==="image"?runImage(tool.slug,files,values):runImagesToPdf(files,values));if(id===generation.current)showFileResult(fr)}
   else {const r=tool.slug==="regex-tester"?await regexTest(values):runTool(tool.slug,values);if(id===generation.current)setResult(r)}
  }catch(e){if(id===generation.current)setError(e instanceof Error?e.message:"Unable to process input.")}
  finally{if(id===generation.current)setBusy(false)}
 }
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setCopyNotice("Copied to clipboard.")}catch{setCopyNotice("Clipboard unavailable. Select the output and copy manually.")}}
 function printPreview(){
  if(!result?.preview)return;
  const w=window.open("","_blank");
  if(!w){setCopyNotice("Allow popups to open the print preview.");return}
  w.opener=null;w.document.open();w.document.write(pageHtml(result.preview));w.document.close();w.focus();setTimeout(()=>w.print(),200);
 }
 const output=result?.output??fileResult?.text;
 const cropOverlay=tool.slug==="snapdeal-label-cropper"&&source&&[values.left,values.top,values.width,values.height].every(x=>x!==""&&Number.isFinite(Number(x)))&&Number(values.left)>=0&&Number(values.top)>=0&&Number(values.width)>0&&Number(values.height)>0&&Number(values.left)+Number(values.width)<=100&&Number(values.top)+Number(values.height)<=100;
 const action=tool.slug==="countdown-calculator"?"Start countdown":tool.mode==="calc"?"Calculate":tool.mode==="preview"?"Preview":fileMode?"Process file":"Generate result";
 return <div className="space-y-5">
   <div className="grid items-start gap-5 lg:grid-cols-5">
    <section className={pane+" lg:col-span-2"} aria-labelledby="tool-input">
     <div className="mb-4 flex items-center justify-between gap-3"><h2 id="tool-input" className="text-lg font-semibold text-slate-900">{fileMode?"File and settings":"Your inputs"}</h2><button type="button" className={secondary} onClick={reset} disabled={busy}><RotateCcw size={15}/> Reset</button></div>
     <form onSubmit={e=>{e.preventDefault();void run()}} className="space-y-4">
      {fileMode&&<div>
       <label className="block text-sm font-medium text-slate-700">Choose {tool.mode==="pdf"?"a PDF":multiple?"JPG, PNG or WebP images":"a JPG, PNG or WebP image"}
        <input ref={inputRef} className={field+" mt-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-800"} type="file" accept={tool.mode==="pdf"?".pdf,application/pdf":"image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"} multiple={multiple} onChange={e=>select(e.target.files)} disabled={busy}/>
       </label>
       {files.map((f,i)=><div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs" key={i}><span className="min-w-0 break-all">{i+1}. {f.name} · {fileSize(f.size)}</span>{multiple&&<div className="flex shrink-0 gap-1"><button type="button" aria-label="Move earlier" disabled={busy||i===0} onClick={()=>move(i,-1)} className="rounded border p-1 disabled:opacity-40"><ChevronUp size={14}/></button><button type="button" aria-label="Move later" disabled={busy||i===files.length-1} onClick={()=>move(i,1)} className="rounded border p-1 disabled:opacity-40"><ChevronDown size={14}/></button></div>}</div>)}
       {source&&<div className="mt-3">
         <p className="mb-2 text-xs text-slate-600">{tool.mode==="pdf"?"First-page preview (points)":"Original preview (pixels)"} · {source.width} × {source.height}{source.pages?" · "+source.pages+" pages":""}</p>
         <div className="relative inline-block max-w-full overflow-hidden rounded-lg border bg-slate-100 align-top">
          {/* Local Blob URLs only; no external image fetch. */}
          <PreviewImage unoptimized width={source.width} height={source.height} src={source.url} alt="Selected file preview" className="block max-h-80 max-w-full object-contain" onClick={tool.slug==="image-color-picker"?e=>{const r=e.currentTarget.getBoundingClientRect();const x=Math.min(source.width-1,Math.max(0,Math.floor((e.clientX-r.left)*source.width/r.width))),y=Math.min(source.height-1,Math.max(0,Math.floor((e.clientY-r.top)*source.height/r.height)));setValues(v=>({...v,x:String(x),y:String(y)}));clearResult()}:undefined} style={{width:"auto",height:"auto",...(tool.slug==="image-color-picker"?{cursor:"crosshair"}:{})}}/>
          {cropOverlay&&<div aria-hidden="true" className="pointer-events-none absolute border-2 border-emerald-500 bg-emerald-400/15" style={{left:values.left+"%",top:values.top+"%",width:values.width+"%",height:values.height+"%"}}/>}
         </div>
         {tool.slug==="image-color-picker"&&<p className="mt-1 text-xs text-slate-500">Click an image point to set x/y, then process. Coordinates can also be entered below.</p>}
       </div>}
      </div>}
      {tool.fields.map(f=><label key={f.key} className="block min-w-0"><span className="mb-1.5 block text-sm font-medium text-slate-700">{f.label}</span>
       {f.kind==="textarea"?<textarea className={field+" min-h-32 resize-y"} rows={5} value={values[f.key]} onChange={e=>change(f.key,e.target.value)} disabled={busy} maxLength={500000} spellCheck={false}/>
        :f.kind==="select"?<select className={field} value={values[f.key]} onChange={e=>change(f.key,e.target.value)} disabled={busy}>{f.options?.map(o=><option key={o}>{o}</option>)}</select>
        :<input className={field+(f.kind==="color"?" h-12":"")} type={f.kind} step={f.kind==="number"?"any":undefined} value={values[f.key]} onChange={e=>change(f.key,e.target.value)} disabled={busy}/>}
      </label>)}
      <button className={primary+" w-full"} type="submit" disabled={busy||(fileMode&&!files.length)}><Sparkles size={16}/>{busy?"Processing…":action}</button>
     </form>
     <p className="mt-3 text-xs leading-5 text-slate-500">Inputs and files are processed by this tool in your browser, not submitted to our server. No login required.</p>
    </section>

    <section className={pane+" lg:col-span-3"} aria-labelledby="tool-result">
     <div className="flex items-center gap-2"><FileCheck size={19} className="text-emerald-600"/><h2 id="tool-result" className="text-lg font-semibold text-slate-900">Results</h2></div>
     {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
     {busy&&<p role="status" className="mt-4 text-sm text-slate-600">Processing your inputs locally. Please wait.</p>}
     {!result&&!fileResult&&!busy&&!error&&<div className="mt-4 rounded-xl bg-slate-50 p-5"><h3 className="font-semibold text-slate-800">Ready to start</h3><p className="mt-2 text-sm leading-6 text-slate-600">{tool.benefit}</p><p className="mt-2 text-sm text-slate-500">{fileMode?"Select your file and settings to generate the output.":"Use the example inputs or replace them with your own values, then run the tool."}</p></div>}
     {result?.metrics&&<dl className="mt-4 grid gap-3 sm:grid-cols-2">{result.metrics.map(([k,v])=><div key={k} className="min-w-0 rounded-xl bg-emerald-50 p-4"><dt className="text-xs font-medium text-emerald-900">{k}</dt><dd className="mt-1 break-words text-lg font-bold tabular-nums text-slate-900">{v}</dd></div>)}</dl>}
     {fileResult?.details&&<dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">{fileResult.details.map(([k,v],i)=><div key={i} className="flex flex-wrap justify-between gap-2 p-3 text-sm"><dt className="text-slate-600">{k}</dt><dd className="min-w-0 max-w-full break-all font-medium text-slate-900">{v}</dd></div>)}</dl>}
     {result?.card&&<div className="mt-4 rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500">{result.card.url}</p><h3 className="mt-1 break-words text-lg font-semibold text-slate-900">{result.card.title}</h3><p className="mt-1 break-words text-sm text-slate-600">{result.card.description}</p>{result.card.image&&<p className="mt-2 break-all text-xs text-slate-500">Image URL: {result.card.image}</p>}</div>}
     {result?.css&&<div className="mt-4 flex h-36 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-7">{result.css.boxShadow?<div className="h-16 w-36 rounded-xl bg-white" style={result.css}/>:<div className="h-full w-full rounded-lg" style={result.css}/>}</div>}
     {result?.table&&<div className="mt-4 max-h-96 overflow-auto rounded-lg border border-slate-200" tabIndex={0} aria-label="Result table"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-100"><tr>{result.table[0].map((s,i)=><th scope="col" className="whitespace-nowrap px-3 py-3" key={i}>{s}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{result.table.slice(1).map((r,i)=><tr key={i}>{r.map((s,j)=><td className="whitespace-pre-wrap break-all px-3 py-2 align-top" key={j}>{s}</td>)}</tr>)}</tbody></table></div>}
     {result?.preview!==undefined&&<div className="mt-4"><iframe title="Safe rendered preview" sandbox="" className="h-80 w-full rounded-lg border border-slate-200 bg-white" srcDoc={pageHtml(result.preview)}/>{tool.slug==="html-to-pdf"&&<button type="button" className={primary+" mt-3"} onClick={printPreview}><ArrowDownToLine size={16}/> Print / Save as PDF</button>}</div>}
     {fileResult?.preview&&previewUrl&&<div className="mt-4 flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">{ }<PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={previewUrl} alt="Generated output preview" className="max-h-96 max-w-full object-contain"/></div>}
     {output!==undefined&&<div className="mt-4">
      <label className="block text-sm font-medium text-slate-700">Output<textarea className={field+" mt-1.5 min-h-28 resize-y font-mono text-xs"} rows={Math.min(12,Math.max(4,output.split("\n").length))} value={output} readOnly spellCheck={false}/></label>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={secondary} onClick={()=>void copy(output)}><Copy size={15}/> Copy output</button><button type="button" className={secondary} onClick={()=>downloadText(output,result?.ext??"txt",tool.slug)}><ArrowDownToLine size={15}/> Download {result?.ext?.toUpperCase()??"TXT"}</button></div>
     </div>}
     {fileResult?.blob&&outUrl&&<a className={primary+" mt-4"} href={outUrl} download={fileResult.name}><ArrowDownToLine size={16}/> Download {fileResult.name?.split(".").at(-1)?.toUpperCase()??"file"}</a>}
     {fileResult?.secondary&&secondaryUrl&&<a className={secondary+" ml-2 mt-4"} href={secondaryUrl} download={fileResult.secondary.name}><ArrowDownToLine size={16}/> Print-size PDF</a>}
     {(result?.notice||fileResult?.message)&&<p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">{result?.notice??fileResult?.message}</p>}
     {copyNotice&&<p className="mt-2 text-sm text-emerald-800" role="status">{copyNotice}</p>}
    </section>
   </div>
 </div>;
}
