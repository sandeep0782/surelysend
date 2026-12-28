import type { Metadata } from "next";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

const title="Free Customer Engagement Platform | SurelySend Pricing";
const description="SurelySend has no subscription, platform or campaign management fee. Pay only actual applicable third-party messaging, email, AI or telephony service costs.";
export const metadata:Metadata={title,description,alternates:{canonical:"https://surelysend.com/pricing"},robots:{index:true,follow:true},openGraph:{title,description,url:"https://surelysend.com/pricing",siteName:"SurelySend",type:"website"},twitter:{card:"summary",title,description}};

const rows=[
 ["WhatsApp marketing","/solutions/whatsapp-marketing","Applicable messaging or connected-provider costs"],
 ["Email marketing","/solutions/email-marketing","Applicable email delivery or sender-provider costs"],
 ["AI voice calling","/solutions/ai-voice-calling","Applicable AI processing and telephone provider costs"],
 ["Instagram integration (planned)",null,"Applicable provider costs, if any; not available yet"],
 ["Contact management, campaigns and reporting","/solutions","No separate SurelySend fee; underlying connected-service usage may have a cost"],
 ["Public online tools","/tools","No SurelySend usage fee for public tools"],
] as const;
const questions=[
 ["Is there a monthly SurelySend subscription?","No. There is no SurelySend subscription or platform fee for the software features we provide."],
 ["Are WhatsApp, email and AI calls always free to send?","Not necessarily. A provider can charge for its own service, depending on your configuration, usage and any free allowance. SurelySend does not add a platform fee or markup to actual applicable third-party costs."],
 ["How much will I pay for a particular campaign?","That depends on the selected provider, applicable rates and billable usage. Check the provider's current terms and charges and confirm the configuration before live use. Do not treat an illustrative amount as a current rate card."],
 ["What happens if a third-party service has no applicable charge?","There is no SurelySend platform fee. If no third-party service cost applies to your usage, there is no third-party cost to recover."],
 ["Is Instagram currently available?","No. Instagram integration is planned, with availability subject to supported official capabilities and permissions. The intended free platform model applies, while any actual third-party costs would remain payable."],
];
const a="font-semibold text-emerald-700 underline underline-offset-4";
export default function PricingPage(){
 return <><SurelySendHeader/><main className="bg-white text-slate-900">
   <section className="border-b border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50"><div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
     <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-600"><Link href="/" className={a}>Home</Link><span aria-hidden="true"> / </span>Pricing</nav>
     <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">Free platform. Actual third-party costs only.</h1>
     <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-700">Use SurelySend for customer engagement, marketing, AI voice workflows and online business tools without a SurelySend software subscription. Connected providers may charge for their own services. You pay only those actual applicable third-party costs, without an additional SurelySend markup.</p>
     <div className="mt-7 grid gap-3 sm:grid-cols-3">{["Subscription fee","Platform fee","Campaign management fee"].map(label=><div key={label} className="rounded-xl border border-emerald-200 bg-white p-5"><p className="text-sm text-slate-600">{label}</p><p className="mt-1 text-3xl font-bold text-emerald-700">₹0</p></div>)}</div>
     <div className="mt-7 flex flex-wrap items-center gap-3"><Link href="/login" className="rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white">Business login</Link><Link href="/contact" className="rounded-full border border-slate-300 bg-white px-6 py-3 font-semibold">Ask about access or costs</Link></div>
   </div></section>
   <article className="mx-auto max-w-5xl space-y-10 px-5 py-12 sm:px-8">
     <section><h2 className="text-2xl font-bold">What you pay for each service</h2><div className="mt-5 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[520px] text-left text-sm"><caption className="sr-only">Platform and provider charges by service</caption><thead className="bg-slate-50"><tr><th scope="col" className="p-4">Service</th><th scope="col" className="p-4">SurelySend fee</th><th scope="col" className="p-4">Third-party charges</th></tr></thead><tbody className="divide-y divide-slate-200">{rows.map(([label,href,cost])=><tr key={label}><th scope="row" className="p-4 font-medium">{href?<Link href={href} className={a}>{label}</Link>:label}</th><td className="p-4 font-semibold text-emerald-700">₹0</td><td className="p-4 leading-6 text-slate-600">{cost}</td></tr>)}</tbody></table></div></section>
     <section><h2 className="text-2xl font-bold">How actual costs work</h2><p className="mt-3 leading-7 text-slate-700">For illustration only, if a connected provider requires ₹100 for a particular campaign and no other third-party charges apply, the total applicable service cost is ₹100: ₹100 provider cost plus ₹0 SurelySend fee. This is not a provider rate quotation.</p><p className="mt-3 leading-7 text-slate-700">Provider billing models and free allowances differ. Check the applicable provider costs, account configuration and estimated usage before running a live campaign. No monthly subscription or additional platform charge is imposed by SurelySend.</p></section>
     <section><h2 className="text-2xl font-bold">Frequently asked questions</h2><div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{questions.map(([q,answer])=><details key={q} className="py-4"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 leading-7 text-slate-600">{answer}</p></details>)}</div><p className="mt-5 text-sm leading-7 text-slate-600">Explore the <Link href="/solutions" className={a}>business solutions</Link> and <Link href="/tools" className={a}>free public tools</Link>. For specific charges, <Link href="/contact" className={a}>contact SurelySend</Link>. Read our <Link href="/terms-and-conditions" className={a}>terms of use</Link> for service conditions.</p></section>
   </article>
 </main><SurelySendFooter/></>;
}
