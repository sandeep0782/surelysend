import type { Result, Values } from "./advanced-tool-types";

const fail=(s:string):never=>{throw new Error(s)};
const fmt=(n:number,max=2)=>Number.isFinite(n)?n.toLocaleString("en-IN",{maximumFractionDigits:max}):"Not defined";
const rs=(n:number)=>Number.isFinite(n)?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n):"Not defined";
const pct=(n:number)=>Number.isFinite(n)?fmt(n)+"%":"Not defined";
export const esc=(s:string)=>s.replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[x]!));
const words=(s:string)=>s.match(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu)||[];
const lines=(s:string)=>s.replace(/\r\n?/g,"\n").split("\n");
const units=(s:string)=>[...s].length;
const bytes=(s:string)=>new TextEncoder().encode(s).length;
const titleCase=(s:string)=>s.replace(/[\p{L}\p{M}\p{N}]+/gu,w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());
const url=(s:string)=>{
  let u:URL;try { u=new URL(s.trim()) }catch{return fail("Enter a valid absolute HTTP(S) URL.")};
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return fail("Enter a public HTTP(S) URL without credentials.");
  return u;
};
export function phoneLink(phone:string,message:string){
  const digits=phone.trim().replace(/[+()\s-]/g,"");
  if(!/^[1-9]\d{7,14}$/.test(digits))return fail("Enter 8–15 international digits, including country code.");
  return "https://wa.me/"+digits+(message?"?text="+encodeURIComponent(message):"");
}
function base64Encode(s:string){
 const a=new TextEncoder().encode(s);let out="";
 for(let i=0;i<a.length;i+=8192)out+=String.fromCharCode(...a.subarray(i,i+8192));
 return btoa(out);
}
function base64Decode(s:string,urlSafe=false){
 let v=s.trim().replace(/\s/g,"");if(urlSafe)v=v.replace(/-/g,"+").replace(/_/g,"/");
 if(!/^[A-Za-z0-9+/]*={0,2}$/.test(v)||v.length%4===1)return fail("Invalid Base64.");
 if(!v.includes("="))v=v.padEnd(Math.ceil(v.length/4)*4,"=");
 return new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(v),c=>c.charCodeAt(0)));
}
function randomBelow(n:number){
 if(!Number.isInteger(n)||n<1||n>2**32)return fail("Random range is unsupported.");
 const ceiling=Math.floor(2**32/n)*n;const a=new Uint32Array(1);
 do{crypto.getRandomValues(a)}while(a[0]>=ceiling);
 return a[0]%n;
}
function uuid(){
 if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
 const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
 const s=Array.from(a,n=>n.toString(16).padStart(2,"0")).join("");
 return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join("-");
}
function dateOnly(s:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return fail("Enter a valid date.");
 const n=Date.parse(s+"T00:00:00Z");
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s)return fail("Enter a valid calendar date.");
 return n;
}
const quoteCsv=(s:string,safe=false)=>{if(safe&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
export function csvRows(s:string){
 if(s.length>500000)return fail("CSV is limited to 500,000 characters.");
 s=s.replace(/^\uFEFF/,"");const rows:string[][]=[];let row:string[]=[],field="",quoted=false,closed=false;
 for(let i=0;i<s.length;i++){
  const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue;}
  if(c==='"'){if(field||closed)return fail("Unexpected quote in CSV.");quoted=true;continue;}
  if(c===","||c==="\n"||c==="\r"){
   row.push(field);field="";closed=false;
   if(c!==","){rows.push(row);row=[];if(c==="\r"&&s[i+1]==="\n")i++;}
   continue;
  }
  if(closed)return fail("Unexpected text after quoted CSV field.");field+=c;
 }
 if(quoted)return fail("Unclosed CSV quote.");
 if(field||row.length||closed){row.push(field);rows.push(row)}
 if(!rows.length)return fail("Enter a CSV header row.");
 if(rows.length>10001)return fail("Maximum 10,000 data rows.");
 const width=rows[0].length;
 if(width>200)return fail("Maximum 200 columns.");
 if(!rows.every(r=>r.length===width))return fail("Rows have inconsistent column counts.");
 return rows;
}
function rgb(s:string):[number,number,number]{
 const hex=s.trim().match(/^#([a-f\d]{3}|[a-f\d]{6})$/i);
 if(hex){let h=hex[1];if(h.length===3)h=h.split("").map(x=>x+x).join("");return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)) as [number,number,number]}
 const m=s.trim().match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
 if(m&&m.slice(1).every(x=>Number(x)<=255))return m.slice(1).map(Number) as [number,number,number];
 return fail("Enter #RGB, #RRGGBB or rgb(r, g, b).");
}
export const hexColor=(s:string)=>"#"+rgb(s).map(n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
function compare(a:string,b:string){
 const left=lines(a),right=lines(b);
 if(left.length>300||right.length>300||a.length>100000||b.length>100000)return fail("Limit 300 lines and 100 KB per side.");
 const score=Array.from({length:left.length+1},()=>new Uint16Array(right.length+1));
 for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--)score[i][j]=left[i]===right[j]?1+score[i+1][j+1]:Math.max(score[i+1][j],score[i][j+1]);
 let i=0,j=0,added=0,removed=0;const out:string[]=[];
 while(i<left.length||j<right.length){
  if(i<left.length&&j<right.length&&left[i]===right[j]){out.push("  "+left[i++]);j++}
  else if(j<right.length&&(i===left.length||score[i][j+1]>score[i+1][j])){out.push("+ "+right[j++]);added++}
  else {out.push("- "+left[i++]);removed++}
 }
 return {metrics:[["Added lines",String(added)],["Removed lines",String(removed)]],output:out.join("\n")} as Result;
}
export function runTool(slug:string,v:Values,now=Date.now()):Result{
 const n=(key:string,min=-1e12,max=1e12)=>{const value=Number(v[key]);if(!v[key]?.trim()||!Number.isFinite(value)||value<min||value>max)return fail("Enter a valid number for "+key+" ("+min+" to "+max+").");return value};
 const int=(key:string,min:number,max:number)=>{const value=n(key,min,max);if(!Number.isInteger(value))return fail(key+" must be a whole number.");return value};
 const pos=(key:string)=>n(key,0);
 const text=v.text??"";
 if(Object.values(v).some(x=>x.length>500000))return fail("Input exceeds 500,000 characters.");
 const metrics=(...pairs:[string,string][]):Result=>({metrics:pairs});
 if(["amazon-seller-calculator","flipkart-seller-calculator","meesho-seller-calculator"].includes(slug)){
  const price=pos("price"),cost=pos("cost"),fees=pos("base")*n("fee",0,100)/100+pos("fixed")+pos("shipping")+pos("other")+pos("packing");
  const ads=pos("ads"),rate=n("returns",0,100)/100,loss=pos("returnCost"),kept=price-cost-fees-ads;
  const expected=(price-cost-fees)*(1-rate)-loss*rate-ads;
  return {metrics:[["Profit per kept order",rs(kept)],["Expected contribution per dispatch",rs(expected)],["Kept-order margin",pct(price?kept/price*100:NaN)],["Fees, shipping and packing",rs(fees)],["Expected net revenue per dispatch",rs(price*(1-rate))]],notice:"Illustrative input-based model. Enter actual marketplace charges and net return loss; not an actual settlement or official fee quote."};
 }
 switch(slug){
 case "roi-calculator":{const c=pos("cost")+pos("fees"),g=pos("proceeds")-c;if(c===0)return fail("Total cost must be positive.");return metrics(["Total cost",rs(c)],["Net gain",rs(g)],["Total ROI",pct(g/c*100)])}
 case "working-capital-calculator":{const quick=pos("cash")+pos("receivables"),a=quick+pos("inventory")+pos("assets"),l=pos("liabilities");return metrics(["Current assets",rs(a)],["Working capital",rs(a-l)],["Current ratio",fmt(l?a/l:NaN)],["Simplified quick ratio",fmt(l?quick/l:NaN)])}
 case "inventory-turnover-calculator":{const c=pos("cogs"),a=(pos("opening")+pos("closing"))/2,days=int("days",1,36600),turns=a?c/a:NaN;return metrics(["Average inventory",rs(a)],["Turnover (times)",fmt(turns)],["Inventory days",fmt(turns?days/turns:NaN)])}
 case "cash-flow-calculator":{const r=pos("sales")+pos("other"),p=pos("suppliers")+pos("payroll")+pos("capital"),net=r-p;return metrics(["Inflows",rs(r)],["Outflows",rs(p)],["Net cash flow",rs(net)],["Closing cash",rs(n("opening")+net)])}
 case "salary-increment-calculator":{const old=pos("old"),diff=old*n("raise",-100,1000)/100;return metrics(["Revised monthly gross",rs(old+diff)],["Monthly difference",rs(diff)],["Annual gross difference",rs(diff*12)],["Revised annual gross",rs((old+diff)*12)])}
 case "cagr-calculator":{const start=n("start",0.000001),end=pos("end"),years=n("years",0.000001,1000);const growth=(Math.pow(end/start,1/years)-1)*100;if(!Number.isFinite(growth))return fail("Result is outside numerical range.");return metrics(["CAGR",pct(growth)],["Total change",pct((end-start)/start*100)],["Value difference",rs(end-start)])}
 case "profit-loss-statement-generator":{const sales=pos("revenue")-pos("discount"),gross=sales-pos("cogs"),opex=pos("staff")+pos("rent")+pos("marketing")+pos("dep"),op=gross-opex,before=op-pos("interest"),net=before-pos("tax");
  const table=[["Line item","INR"],["Revenue",v.revenue],["Returns and discounts",v.discount],["Net sales",sales.toFixed(2)],["COGS",v.cogs],["Gross profit",gross.toFixed(2)],["Operating expenses + depreciation",opex.toFixed(2)],["Operating profit",op.toFixed(2)],["Interest expense",v.interest],["Profit before tax",before.toFixed(2)],["Entered tax expense",v.tax],["Net profit",net.toFixed(2)]];
  return {metrics:[["Net sales",rs(sales)],["Gross profit",rs(gross)],["Operating profit",rs(op)],["Net profit",rs(net)]],table,output:table.map(r=>r.map(x=>quoteCsv(x)).join(",")).join("\r\n"),ext:"csv"}}
 case "simple-interest-calculator":{const p=pos("principal"),interest=p*n("rate",0,1000)*n("years",0,1000)/100;return metrics(["Simple interest",rs(interest)],["Total",rs(p+interest)])}
 case "tip-calculator":{const b=pos("bill"),tip=b*n("tip",0,100)/100,people=int("people",1,10000);return metrics(["Tip",rs(tip)],["Total bill",rs(b+tip)],["Per person",rs((b+tip)/people)],["Tip per person",rs(tip/people)])}
 case "percentage-difference-calculator":{const a=n("a"),b=n("b"),den=(Math.abs(a)+Math.abs(b))/2;return metrics(["Symmetric difference",pct(den?Math.abs(a-b)/den*100:NaN)],["Change from A to B",pct(a?(b-a)/a*100:NaN)],["Absolute difference",fmt(Math.abs(a-b))])}
 case "unit-converter":{
  const factors:Record<string,[string,number]>={m:["length",1],km:["length",1000],cm:["length",.01],mm:["length",.001],in:["length",.0254],ft:["length",.3048],yd:["length",.9144],mi:["length",1609.344],kg:["mass",1],g:["mass",.001],lb:["mass",.45359237],oz:["mass",.028349523125],L:["volume",1],mL:["volume",.001],"US gal":["volume",3.785411784],"°C":["temp",1],"°F":["temp",1],K:["temp",1]};
  const a=factors[v.from],b=factors[v.to],value=n("value");if(!a||!b||a[0]!==b[0])return fail("Choose units of the same measurement type.");
  let out=value*a[1]/b[1];if(a[0]==="temp"){const c=v.from==="K"?value-273.15:v.from==="°F"?(value-32)*5/9:value;if(c< -273.15000001)return fail("Temperature below absolute zero.");out=v.to==="K"?c+273.15:v.to==="°F"?c*9/5+32:c}
  return metrics(["Converted value",fmt(out,10)+" "+v.to],["Input",fmt(value,10)+" "+v.from])}
 case "time-duration-calculator":{const m=(s:string)=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))return fail("Enter valid clock times.");return Number(s.slice(0,2))*60+Number(s.slice(3))};let duration=m(v.end)-m(v.start);if(duration<0){if(v.overnight!=="Yes")return fail("End is before start; select next-day handling for overnight shifts.");duration+=1440}const br=int("break",0,1440);if(br>duration)return fail("Break exceeds elapsed duration.");return metrics(["Elapsed",Math.floor(duration/60)+" h "+duration%60+" min"],["Net duration",Math.floor((duration-br)/60)+" h "+(duration-br)%60+" min"],["Net decimal hours",fmt((duration-br)/60)])}
 case "countdown-calculator":{const target=new Date(v.target).getTime();if(!Number.isFinite(target))return fail("Choose a valid date and time.");const s=Math.max(0,Math.ceil((target-now)/1000));return {metrics:[["Days",String(Math.floor(s/86400))],["Hours",String(Math.floor(s/3600)%24)],["Minutes",String(Math.floor(s/60)%60)],["Seconds",String(s%60)]],notice:target<=now?"Deadline elapsed.":"Based on the device clock and local time zone."}}
 case "business-days-calculator":{const a=dateOnly(v.start),b=dateOnly(v.end),days=(b-a)/86400000+1;if(days<1||days>36600)return fail("Choose an ordered range up to 100 years.");const holiday=new Set(lines(v.holidays).map(s=>s.trim()).filter(Boolean).map(dateOnly));let work=0,weekend=0,hol=0;for(let x=a;x<=b;x+=86400000){const day=new Date(x).getUTCDay();if(v.weekend!=="None"&&(day===0||v.weekend==="Saturday + Sunday"&&day===6))weekend++;else if(holiday.has(x))hol++;else work++}return metrics(["Business days",String(work)],["Total inclusive days",String(days)],["Weekend days",String(weekend)],["Additional holidays",String(hol)])}
 case "random-number-generator":{const min=int("min",-1e9,1e9),max=int("max",-1e9,1e9),count=int("count",1,1000),range=max-min+1;if(range<1||v.unique==="No"&&count>range)return fail("Invalid range or too many unique values.");const out:number[]=[],used=new Set<number>();if(v.unique==="No"){const swaps=new Map<number,number>();for(let i=0;i<count;i++){const j=i+randomBelow(range-i),picked=swaps.get(j)??j;swaps.set(j,swaps.get(i)??i);out.push(picked+min)}}else for(let i=0;i<count;i++)out.push(min+randomBelow(range));return {output:out.join("\n"),metrics:[["Generated",String(count)]]}}
 case "word-counter":case "character-counter":case "whatsapp-message-length-checker":{
  const w=words(text).length,l=text?lines(text).length:0;
  const g=typeof Intl.Segmenter==="function"?Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(text)).length:units(text);
  return metrics(["Words",String(w)],["Code points",String(units(text))],["Grapheme clusters",String(g)],["UTF-16 units",String(text.length)],["UTF-8 bytes",String(bytes(text))],["Without whitespace",String(units(text.replace(/\s/gu,"")))],["Lines",String(l)],["Line breaks",String(Math.max(0,l-1))],["Approx. reading time",fmt(w/200)+" min"])
 }
 case "case-converter":{let out=text;switch(v.style){case "UPPERCASE":out=text.toUpperCase();break;case "lowercase":out=text.toLowerCase();break;case "Title Case":out=titleCase(text);break;case "Sentence case":out=text.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu,(_,a,b)=>a+b.toUpperCase());break;default:{const w=words(text).map(s=>s.toLowerCase());out=v.style==="camelCase"?w.map((x,i)=>i?x[0].toUpperCase()+x.slice(1):x).join(""):w.join(v.style==="snake_case"?"_":"-");}}return {output:out}}
 case "remove-duplicate-lines":{const seen=new Set<string>(),out:string[]=[];for(const line of lines(text)){const l=v.trim==="Yes"?line.trim():line,k=v.ignoreCase==="Yes"?l.toLowerCase():l;if(!seen.has(k)){seen.add(k);out.push(l)}}return {metrics:[["Removed",String(lines(text).length-out.length)],["Remaining",String(out.length)]],output:out.join("\n")}}
 case "text-compare":return compare(text,v.other);
 case "lorem-ipsum-generator":{const count=int("count",1,50),length=int("words",5,300),bank="Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat".split(" ");const out=Array.from({length:count},(_,i)=>{const s=Array.from({length},(_,j)=>bank[(i*length+j)%bank.length].toLowerCase()).join(" ");return s[0].toUpperCase()+s.slice(1)+"."});return {output:out.join("\n\n"),metrics:[["Words",String(count*length)]]}}
 case "json-formatter":case "json-minifier":{const obj=JSON.parse(text);return {output:JSON.stringify(obj,null,slug==="json-minifier"?undefined:v.indent==="Tabs"?"\t":v.indent==="4 spaces"?4:2),ext:"json",notice:"JSON parsed successfully."}}
 case "base64-encoder-decoder":return {output:v.direction==="Encode"?base64Encode(text):base64Decode(text)};
 case "url-encoder-decoder":return {output:v.direction==="Encode"?encodeURIComponent(text):decodeURIComponent(text)};
 case "uuid-generator":return {output:Array.from({length:int("count",1,500)},uuid).join("\n")};
 case "password-generator":{
  const len=int("length",8,128),count=int("count",1,30);let sets=["abcdefghijklmnopqrstuvwxyz"];if(v.upper==="Yes")sets.push("ABCDEFGHIJKLMNOPQRSTUVWXYZ");if(v.digits==="Yes")sets.push("0123456789");if(v.symbols==="Yes")sets.push("!@#$%^&*_-+=?");
  if(v.ambiguous==="Yes")sets=sets.map(s=>s.replace(/[Il1O0o]/g,""));const all=sets.join("");
  return {output:Array.from({length:count},()=>{let p:string;do{p=Array.from({length:len},()=>all[randomBelow(all.length)]).join("")}while(!sets.every(s=>[...p].some(c=>s.includes(c))));return p}).join("\n"),notice:"Generated locally. Do not reuse passwords; use a password manager."}}
 case "jwt-decoder":{const parts=text.trim().split(".");if(parts.length!==3)return fail("Expected a three-part JWT.");const header=JSON.parse(base64Decode(parts[0],true)),payload=JSON.parse(base64Decode(parts[1],true));if(!header||typeof header!=="object"||!payload||typeof payload!=="object")return fail("Expected JSON objects.");const output={header,payload};return {output:JSON.stringify(output,null,2),notice:"UNVERIFIED: Decoding is not signature verification. Do not trust these claims."}}
 case "unix-timestamp-converter":{let t:number;if(v.direction==="Timestamp to date")t=n("timestamp",-8.64e15,8.64e15)*(v.unit==="seconds"?1000:1);else t=new Date(v.date).getTime();const d=new Date(t);if(!Number.isFinite(d.getTime()))return fail("Invalid time.");return metrics(["UTC ISO",d.toISOString()],["Local time",d.toLocaleString("en-IN")],["Unix seconds",String(t/1000)],["Unix milliseconds",String(t)])}
 case "meta-tag-generator":{const u=url(v.url).href;return {output:'<title>'+esc(v.title)+'</title>\n<meta name="description" content="'+esc(text)+'">\n<link rel="canonical" href="'+esc(u)+'">\n<meta name="robots" content="'+esc(v.robots)+'">',ext:"html"}}
 case "utm-link-builder":{const u=url(v.url);if(!v.source.trim()||!v.medium.trim()||!v.campaign.trim())return fail("Source, medium and campaign are required.");for(const key of ["source","medium","campaign","term","content"]){const k="utm_"+key;if(v[key].trim())u.searchParams.set(k,v[key].trim());else u.searchParams.delete(k)}return {output:u.href}}
 case "robots-txt-generator":{if(!/^(\*|[A-Za-z][A-Za-z0-9_-]*)$/.test(v.agent))return fail("Use * or a single crawler name.");const path=(s:string)=>lines(s).map(x=>x.trim()).filter(Boolean).map(x=>{if(!x.startsWith("/")||/[\r\n]/.test(x))return fail("Rules must begin with /.");return x});const dis=path(v.disallow),allow=path(v.allow);return {output:["User-agent: "+v.agent,...dis.map(x=>"Disallow: "+x),...allow.map(x=>"Allow: "+x),...(v.url.trim()?["","Sitemap: "+url(v.url).href]:[])].join("\n"),ext:"txt"}}
 case "xml-sitemap-generator":{const raw=lines(text).map(s=>s.trim()).filter(Boolean);if(!raw.length||raw.length>5000)return fail("Enter 1–5,000 page URLs.");const urls=raw.map(url);if(!urls.every(u=>u.origin===urls[0].origin&&!u.hash))return fail("All URLs must be on the same origin, without fragments.");const list=[...new Set(urls.map(u=>u.href))];return {output:'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+list.map(s=>"  <url><loc>"+esc(s)+"</loc></url>").join("\n")+"\n</urlset>",ext:"xml",metrics:[["Distinct URLs",String(list.length)]]}}
 case "open-graph-preview":{const u=url(v.url),img=v.image.trim()?url(v.image).href:"";const tags=[["og:title",v.title],["og:description",text],["og:url",u.href],["og:type","website"],...(img?[["og:image",img]]:[])];return {output:tags.map(([k,val])=>'<meta property="'+k+'" content="'+esc(val)+'">').join("\n"),ext:"html",card:{title:v.title,description:text,url:u.hostname,image:img}}}
 case "keyword-density-checker":{const w=words(text.toLowerCase()),k=words(v.keyword.toLowerCase());if(!k.length)return fail("Enter a keyword or phrase.");let count=0;for(let i=0;i<=w.length-k.length;){if(k.every((x,j)=>x===w[i+j])){count++;i+=k.length}else i++}return metrics(["Total words",String(w.length)],["Phrase matches",String(count)],["Occurrences per word",pct(w.length?count/w.length*100:NaN)])}
 case "whatsapp-link-generator":return {output:phoneLink(v.phone,text)};
 case "slug-generator":{const s=text.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");if(!s)return fail("Input did not produce a Latin-script slug.");return {output:s}}
 case "whitespace-remover":return {output:v.style==="Trim each line"?lines(text).map(s=>s.trim()).join("\n"):v.style==="Collapse horizontal spaces"?text.replace(/[^\S\r\n]+/g," "):v.style==="Collapse all whitespace"?text.replace(/\s+/g," ").trim():text.replace(/\s+/g,"")};
 case "text-sorter":{const collator=new Intl.Collator(undefined,{numeric:v.style.startsWith("Natural")});return {output:lines(text).sort((a,b)=>collator.compare(a,b)*(v.style.endsWith("Z to A")?-1:1)).join("\n")}}
 case "find-and-replace":{if(!v.find)return fail("Enter text to find.");const pattern=new RegExp(v.find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),v.ignoreCase==="Yes"?"giu":"gu");let count=0;const output=text.replace(pattern,()=>{count++;return v.replace});return {metrics:[["Replacements",String(count)]],output}}
 case "html-encoder-decoder":{const named:Record<string,string>={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:"\u00a0"};return {output:v.direction==="Encode"?esc(text):text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]!=="#")return named[k.toLowerCase()]??m;const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"�"})}}
 case "json-to-csv":{const arr=JSON.parse(text);if(!Array.isArray(arr)||!arr.length||arr.length>10000||!arr.every(x=>x&&typeof x==="object"&&!Array.isArray(x)))return fail("Enter an array of 1–10,000 objects.");const keys=[...new Set<string>(arr.flatMap(x=>Object.keys(x)))];if(!keys.length||keys.length>200)return fail("Expected 1–200 columns.");const safe=v.safe==="Yes",rows=[keys,...arr.map(x=>keys.map(k=>{if(!Object.hasOwn(x,k)||x[k]===null)return "";return typeof x[k]==="object"?JSON.stringify(x[k]):String(x[k])}))];return {output:rows.map(r=>r.map(s=>quoteCsv(s,safe)).join(",")).join("\r\n"),ext:"csv",metrics:[["Records",String(arr.length)],["Columns",String(keys.length)]]}}
 case "csv-to-json":case "csv-viewer":{const rows=csvRows(text),headers=rows[0];if(slug==="csv-viewer")return {table:rows.slice(0,501),metrics:[["Data rows",String(rows.length-1)],["Columns",String(headers.length)]],notice:rows.length>501?"Showing the first 500 data rows.":undefined};if(headers.some(x=>!x.trim())||new Set(headers).size!==headers.length)return fail("Headers must be distinct and nonempty.");return {output:JSON.stringify(rows.slice(1).map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]]))),null,2),ext:"json"}}
 case "color-converter":{const [r,g,b]=rgb(text),hex=hexColor(text),a=[r/255,g/255,b/255],max=Math.max(...a),min=Math.min(...a),d=max-min,l=(max+min)/2;let h=0;if(d)h=60*(max===a[0]?((a[1]-a[2])/d+6)%6:max===a[1]?(a[2]-a[0])/d+2:(a[0]-a[1])/d+4);const sat=d?d/(1-Math.abs(2*l-1)):0;return {metrics:[["HEX",hex],["RGB",`rgb(${r}, ${g}, ${b})`],["HSL",`hsl(${Math.round(h)}, ${Math.round(sat*100)}%, ${Math.round(l*100)}%)`]],css:{background:hex},output:hex}}
 case "meta-length-checker":return {metrics:[["Title code points",String(units(v.title))],["Description code points",String(units(text))],["Title UTF-16 units",String(v.title.length)],["Description UTF-16 units",String(text.length)]],card:{title:v.title,description:text,url:"Preview (not live search result)"}};
 case "whatsapp-message-formatter":{const mark:Record<string,string>={Bold:"*",Italic:"_",Strikethrough:"~",Monospace:"```"};const m=mark[v.style];return {output:m?m+text+m:lines(text).map((s,i)=>s?(v.style==="Bulleted lines"?"- ":(i+1)+". ")+s:s).join("\n")}}
 case "css-gradient-generator":{const css=`linear-gradient(${((n("angle")%360)+360)%360}deg, ${hexColor(v.first)}, ${hexColor(v.second)})`;return {css:{background:css},output:"background: "+css+";",ext:"css"}}
 case "css-box-shadow-generator":{const [r,g,b]=rgb(v.color);const css=`${v.inset==="Yes"?"inset ":""}${n("x",-500,500)}px ${n("y",-500,500)}px ${n("blur",0,500)}px ${n("spread",-500,500)}px rgba(${r}, ${g}, ${b}, ${n("opacity",0,100)/100})`;return {css:{boxShadow:css},output:"box-shadow: "+css+";",ext:"css"}}
 case "email-signature-generator":{if(!v.name.trim()||!/^\S+@[^\s@]+\.[^\s@]+$/.test(v.email)||/[<>"\r\n]/.test(v.email))return fail("Enter a name and valid email.");const web=v.url.trim()?url(v.url).href:"";const parts=[v.name,v.role,v.company,v.email,v.phone,web].filter(x=>x.trim());const output='<div><strong>'+esc(v.name)+'</strong><br>'+parts.slice(1).map(s=>esc(s)).join("<br>")+'</div>';return {output,ext:"html",notice:parts.join(" · ")}}
 default:return fail("This tool uses a dedicated file, preview or QR processor.");
 }
}
