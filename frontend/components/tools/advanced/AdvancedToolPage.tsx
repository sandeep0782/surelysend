import { RelatedGuides } from "@/components/public/PublicEditorial";
import Link from "next/link";
import type { Metadata } from "next";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { advancedTools } from "@/lib/advanced-tool-registry";
import { tools } from "@/components/tools/toolsData";
import ToolWorkbench from "./ToolWorkbench";

const link="font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900";
const heading="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl";
const section="space-y-3 text-sm leading-7 text-slate-700 sm:text-base";
const origin="https://surelysend.com";

export function toolMetadata(slug:string):Metadata {
 const t=advancedTools[slug];
 const title=t.name+" – Free Online Tool | SurelySend";
 const description=t.benefit;
 const url=origin+"/tools/"+slug;
 return {title,description,alternates:{canonical:url},robots:{index:true,follow:true},
   openGraph:{title,description,url,type:"website",siteName:"SurelySend",locale:"en_IN"},twitter:{card:"summary",title,description}};
}
export default function AdvancedToolPage({slug}:{slug:string}){
 const t=advancedTools[slug];
 const related=t.related.map(id=>tools.find(item=>item.href==="/tools/"+id)).filter(x=>x!==undefined);
 return <><SurelySendHeader/><main className="min-h-screen bg-slate-50 text-slate-900"><div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
  <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-2 text-sm text-slate-500"><Link href="/" className="hover:text-emerald-700">Home</Link><span aria-hidden="true">/</span><Link href="/tools" className="hover:text-emerald-700">Free tools</Link><span aria-hidden="true">/</span><span aria-current="page">{t.name}</span></nav>
  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.name}</h1>
  <p className="mb-7 mt-2 max-w-3xl text-base leading-relaxed text-slate-600">{t.benefit}</p>
  <ToolWorkbench tool={t}/>
  <article className="mt-8 space-y-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
   <section className={section}><h2 className={heading}>How to use the {t.name}</h2>
    <ol className="list-decimal space-y-2 pl-5">
     {(t.mode==="pdf"||t.mode==="image"||t.mode==="images-to-pdf")&&<li>Select {t.mode==="pdf"?"your original PDF":t.mode==="images-to-pdf"?"the images in their intended page order":"a local raster image"} in the file picker.</li>}
     {t.fields.length>0&&<li>Enter or review the following options: {t.fields.map(f=>f.label).join("; ")}.</li>}
     <li>{t.mode==="calc"?"Calculate the result and review the values.":t.mode==="preview"?"Generate the safe preview and inspect the content.":t.mode==="pdf"||t.mode==="image"||t.mode==="images-to-pdf"?"Process the file, then inspect and download the result.":"Generate the output and copy or download it as needed."}</li>
     <li>Check the example and limitations below to make sure the output meets your intended use.</li>
    </ol>
   </section>
   <section className={section}><h2 className={heading}>How the tool works</h2><p>{t.method}</p></section>
   <section className={section}><h2 className={heading}>Worked example</h2><div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-emerald-950">{t.example}</div></section>
   <section className={section}><h2 className={heading}>Important limitations and checks</h2><p>{t.limit}</p>{t.reference&&<p>Reference: <a href={t.reference[1]} className={link} target="_blank" rel="noopener noreferrer">{t.reference[0]}</a>.</p>}</section>
   <section className={section}><h2 className={heading}>Frequently asked question</h2><h3 className="font-semibold text-slate-900">{t.faq}</h3><p>{t.answer}</p></section>
   {related.length>0&&<section className={section}><h2 className={heading}>Related SurelySend tools</h2><div className="grid gap-3 sm:grid-cols-2">{related.map(r=><Link key={r.href} href={r.href} className="rounded-xl border border-slate-200 p-4 hover:border-emerald-400 hover:bg-emerald-50"><span className="font-semibold text-emerald-700">{r.name}</span><span className="mt-1 block text-sm text-slate-600">{r.description}</span></Link>)}</div></section>}
   <RelatedGuides slug={slug}/>
   <p className="border-t border-slate-200 pt-4 text-sm text-slate-600">Report a calculation, output or accessibility issue via <Link className={link} href="/contact">Contact SurelySend</Link>. You can also browse <Link className={link} href="/tools">all tools</Link>, our <Link className={link} href="/privacy-policy">privacy policy</Link> and <Link className={link} href="/disclaimer">disclaimer</Link>.</p>
  </article>
 </div></main><SurelySendFooter/></>;
}
