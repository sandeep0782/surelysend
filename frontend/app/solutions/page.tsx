import type { Metadata } from "next";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { ChannelOverview } from "@/components/public/ChannelOverview";

const title="Customer Engagement Solutions | SurelySend";
const description="Compare free SurelySend WhatsApp, email and AI voice workflows. Pay only applicable third-party service costs. Instagram integration is planned.";
export const metadata:Metadata={title,description,alternates:{canonical:"https://surelysend.com/solutions"},robots:{index:true,follow:true},openGraph:{title,description,url:"https://surelysend.com/solutions",type:"website",siteName:"SurelySend"}};
export default function Solutions(){
 return <><SurelySendHeader/><main className="bg-white text-slate-900">
  <section className="bg-emerald-50"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8"><Link href="/" className="text-sm font-semibold text-emerald-700 underline">Home</Link><h1 className="mt-4 max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl">Customer engagement, marketing and AI automation</h1><p className="mt-4 max-w-3xl text-lg leading-8 text-slate-700">SurelySend charges no platform or subscription fee. Pay only actual applicable third-party costs. Use the channel that suits the customer’s purpose: a message for a short update, an email for detailed product information, or a configured voice agent for a permitted conversation. Learn how to prepare campaigns and review outcomes.</p><Link href="/contact" className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white">Discuss your business requirements</Link><Link href="/pricing" className="ml-4 mt-6 inline-block font-semibold text-emerald-700 underline underline-offset-4">View pricing</Link></div></section>
  <ChannelOverview standalone/>
  <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8"><h2 className="text-2xl font-bold">Choose a channel for the customer’s task</h2><div className="mt-5 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[560px] text-left text-sm"><caption className="sr-only">Suggested communication channel by task</caption><thead className="bg-slate-50"><tr><th scope="col" className="p-4">Customer task</th><th scope="col" className="p-4">Suggested channel</th><th scope="col" className="p-4">Check before contact</th></tr></thead><tbody className="divide-y divide-slate-200">{[
  ["Requested order update","WhatsApp or email","Accurate order information and authorised recipient"],
  ["New collection announcement","Email or WhatsApp","Permission for promotional messages and an opt-out process"],
  ["Existing order confirmation","AI voice where calling is permitted","Clear AI disclosure, accurate order reference and review of ambiguous answers"],
  ["Customer social enquiry","Instagram (planned)","Supported official integration and account permissions when available"]
  ].map(([task,channel,check])=><tr key={task}><th scope="row" className="p-4 font-medium">{task}</th><td className="p-4">{channel}</td><td className="p-4 text-slate-600">{check}</td></tr>)}</tbody></table></div>
  <h2 className="mt-9 text-2xl font-bold">Use communication results responsibly</h2><p className="mt-3 max-w-3xl leading-7 text-slate-700">A campaign delivery, email click or AI conversation summary is not proof of a purchase. Check actual customer and order records, maintain appropriate permissions for the intended channel, and review uncertain outcomes before taking action. The platform currently offers separate campaign and reporting workflows; cross-channel automated journeys are not promised.</p><Link className="mt-4 inline-flex font-semibold text-emerald-700 underline" href="/guides/responsible-customer-messaging">Read the responsible campaign guide</Link>
  <p className="mt-6 text-sm text-slate-600">Need calculators rather than a communication account? <Link href="/tools" className="font-semibold text-emerald-700 underline">Explore the free public tools.</Link></p></section>
 </main><SurelySendFooter/></>;
}
