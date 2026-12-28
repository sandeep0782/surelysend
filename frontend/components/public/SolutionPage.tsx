import type { Metadata } from "next";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { publicSolutions, type PublicSolution } from "@/lib/public-solutions";

const origin="https://surelysend.com";
const anchor="font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-900";
export function solutionMetadata(s:PublicSolution):Metadata{
 const title=s.name+" for Businesses | SurelySend";
 const url=origin+"/solutions/"+s.slug;
 return {title,description:s.intro,alternates:{canonical:url},robots:{index:true,follow:true},openGraph:{title,description:s.intro,url,type:"website",siteName:"SurelySend",locale:"en_IN"},twitter:{card:"summary",title,description:s.intro}};
}
export default function SolutionPage({solution:s}:{solution:PublicSolution}){
 return <><SurelySendHeader/><main className="bg-white text-slate-900">
  <section className="border-b border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50"><div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
   <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-600"><Link href="/" className={anchor}>Home</Link><span aria-hidden="true"> / </span><Link href="/solutions" className={anchor}>Solutions</Link><span aria-hidden="true"> / </span>{s.name}</nav>
   <h1 className="max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl">{s.title}</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-slate-700">{s.intro}</p>
   <p className="mt-5 text-sm font-medium leading-7 text-slate-700">₹0 SurelySend platform fee. Actual applicable third-party costs may still apply. <Link href="/pricing" className={anchor}>View pricing details</Link>.</p>
   <div className="mt-6 flex flex-wrap gap-3"><Link href="/login" className="rounded-full bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700">Business login</Link><Link href="/contact" className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-bold">Ask about setup</Link></div>
  </div></section>
  <article className="mx-auto max-w-5xl space-y-12 px-5 py-12 sm:px-8">
   <section><h2 className="text-2xl font-bold">Plan and review a campaign</h2><ol className="mt-5 list-decimal space-y-5 pl-6">{s.steps.map(([name,detail])=><li key={name} className="pl-1"><h3 className="font-semibold">{name}</h3><p className="mt-1 leading-7 text-slate-700">{detail}</p></li>)}</ol></section>
   <section><h2 className="text-2xl font-bold">Practical business use cases</h2><div className="mt-5 grid gap-4 md:grid-cols-3">{s.use.map(([name,detail])=><article key={name} className="rounded-xl border border-slate-200 p-5"><h3 className="font-semibold">{name}</h3><p className="mt-2 text-sm leading-7 text-slate-700">{detail}</p></article>)}</div></section>
   <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6"><h2 className="text-xl font-bold">Important checks and limitations</h2><p className="mt-3 leading-7 text-slate-700">{s.limits}</p><p className="mt-3 text-sm"><Link href="/privacy-policy" className={anchor}>Privacy policy</Link> · <Link href="/terms-and-conditions" className={anchor}>Terms of use</Link> · <Link href="/disclaimer" className={anchor}>Disclaimer</Link></p></section>
   <section><h2 className="text-2xl font-bold">Frequently asked questions</h2><div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{s.faq.map(([q,a])=><details key={q} className="py-4"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 leading-7 text-slate-700">{a}</p></details>)}</div></section>
   <section><h2 className="text-2xl font-bold">Explore complementary workflows</h2><ul className="mt-4 grid gap-3 sm:grid-cols-2">{publicSolutions.filter(x=>x.slug!==s.slug).map(x=><li key={x.slug}><Link href={"/solutions/"+x.slug} className="block rounded-xl border border-slate-200 p-4 font-semibold text-emerald-700 hover:border-emerald-400">{x.name}</Link></li>)}</ul><p className="mt-5 leading-7 text-slate-600">Understand responsible campaign preparation in our <Link href={s.guide} className={anchor}>customer messaging guide</Link>, or explore the <Link href="/tools" className={anchor}>free business tools</Link>.</p></section>
  </article></main><SurelySendFooter/></>;
}
