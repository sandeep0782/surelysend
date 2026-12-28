import type { Metadata } from "next";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { tools } from "@/components/tools/toolsData";
import { publicGuides, type PublicGuide } from "@/lib/public-guides";

const origin="https://surelysend.com";
const link="font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-900";

export function guideMetadata(guide:PublicGuide):Metadata {
 const title=guide.title+" | SurelySend Guides";
 const url=origin+"/guides/"+guide.slug;
 return {title,description:guide.description,alternates:{canonical:url},robots:{index:true,follow:true},openGraph:{title,description:guide.description,url,siteName:"SurelySend",type:"article",locale:"en_IN"},twitter:{card:"summary",title,description:guide.description}};
}
export default function GuideArticle({guide}:{guide:PublicGuide}){
 const related=guide.tools.map(slug=>tools.find(t=>t.href==="/tools/"+slug && t.status==="live")).filter(t=>t!==undefined);
 const schema={"@context":"https://schema.org","@type":"Article",headline:guide.title,description:guide.description,mainEntityOfPage:origin+"/guides/"+guide.slug,author:{"@type":"Organization",name:"SurelySend",url:origin+"/about"},publisher:{"@type":"Organization",name:"SurelySend",url:origin},inLanguage:"en"};
 return <><SurelySendHeader/><main className="bg-white text-slate-900">
  <article className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
   <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
   <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap gap-2 text-sm text-slate-500"><Link href="/" className={link}>Home</Link><span aria-hidden="true">/</span><Link href="/guides" className={link}>Guides</Link><span aria-hidden="true">/</span><span aria-current="page">{guide.title}</span></nav>
   <header className="border-b border-slate-200 pb-7"><h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{guide.title}</h1><p className="mt-4 text-lg leading-8 text-slate-600">{guide.description}</p><p className="mt-4 text-sm text-slate-500">Published by <Link href="/about" className={link}>SurelySend</Link></p></header>
   <p className="mt-7 text-base leading-8 text-slate-700">{guide.intro}</p>
   <nav aria-label="In this guide" className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-5"><h2 className="font-bold">In this guide</h2><ul className="mt-3 space-y-2 text-sm">{guide.sections.map(([title],i)=><li key={title}><a href={"#section-"+i} className={link}>{title}</a></li>)}</ul></nav>
   {guide.sections.map(([title,paragraphs],i)=><section key={title} id={"section-"+i} className="scroll-mt-32 pt-9"><h2 className="text-2xl font-bold tracking-tight">{title}</h2><div className="mt-4 space-y-4 text-base leading-8 text-slate-700">{paragraphs.map(p=><p key={p}>{p}</p>)}</div></section>)}
   <section className="mt-10 rounded-2xl border border-slate-200 p-5 sm:p-7"><h2 className="text-xl font-bold">Try the related tools</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{related.map(t=><li key={t.href}><Link href={t.href} className="block h-full rounded-lg border border-slate-200 p-3 hover:border-emerald-400"><span className="font-semibold text-emerald-700">{t.name}</span><span className="mt-1 block text-sm leading-6 text-slate-600">{t.description}</span></Link></li>)}</ul></section>
   <section className="mt-9"><h2 className="text-2xl font-bold">Frequently asked questions</h2><div className="mt-3 divide-y divide-slate-200">{guide.faq.map(([q,a])=><details key={q} className="py-4"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 leading-7 text-slate-700">{a}</p></details>)}</div></section>
   <p className="mt-8 border-t border-slate-200 pt-5 text-sm leading-7 text-slate-600">These examples are educational. Use the actual current terms, official requirements and your own records when making decisions. Have a correction or question? <Link href="/contact" className={link}>Contact SurelySend</Link>. Read our <Link href="/disclaimer" className={link}>disclaimer</Link>.</p>
   <nav aria-label="More guides" className="mt-7"><h2 className="text-xl font-bold">Explore more guides</h2><ul className="mt-3 space-y-2">{publicGuides.filter(g=>g.slug!==guide.slug).map(g=><li key={g.slug}><Link className={link} href={"/guides/"+g.slug}>{g.title}</Link></li>)}</ul></nav>
  </article></main><SurelySendFooter/></>;
}
