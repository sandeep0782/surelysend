import type { Metadata } from "next";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { publicGuides } from "@/lib/public-guides";

const title="Practical Business and Online Tool Guides | SurelySend";
const description="Learn to calculate seller contribution, set prices, prepare shipping labels, check files and plan responsible business messaging.";
export const metadata:Metadata={title,description,alternates:{canonical:"https://surelysend.com/guides"},robots:{index:true,follow:true},openGraph:{title,description,url:"https://surelysend.com/guides",siteName:"SurelySend",type:"website"}};
export default function GuidesPage(){
 return <><SurelySendHeader/><main className="min-h-screen bg-slate-50"><section className="bg-emerald-50 px-5 py-12 sm:py-16"><div className="mx-auto max-w-5xl"><Link href="/" className="text-sm font-semibold text-emerald-700">Home</Link><h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900">Practical business and tool guides</h1><p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">Learn how to combine calculations and utilities in real workflows: compare seller costs, verify shipping documents, prepare product images and communicate responsibly with customers.</p></div></section>
 <section className="mx-auto max-w-5xl px-5 py-10"><div className="grid gap-5 md:grid-cols-2">{publicGuides.map(g=><article key={g.slug} className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold"><Link className="hover:text-emerald-700" href={"/guides/"+g.slug}>{g.title}</Link></h2><p className="mt-3 leading-7 text-slate-600">{g.description}</p><Link className="mt-4 inline-block font-semibold text-emerald-700" href={"/guides/"+g.slug}>Read guide →</Link></article>)}</div><p className="mt-8 text-sm leading-7 text-slate-600">All examples are illustrative. Use the tools alongside your records and check current official terms. <Link href="/tools" className="font-semibold text-emerald-700 underline">Browse all tools</Link> or <Link href="/contact" className="font-semibold text-emerald-700 underline">suggest a correction</Link>.</p></section></main><SurelySendFooter/></>;
}
