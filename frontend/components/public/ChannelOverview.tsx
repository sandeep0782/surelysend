import Link from "next/link";
import { MessageCircle, Mail, PhoneCall, Camera } from "lucide-react";

const channels = [
  {name:"WhatsApp Marketing", href:"/solutions/whatsapp-marketing", icon:MessageCircle, color:"bg-emerald-50 text-emerald-700", description:"Manage authorised senders, consented contacts, approved templates, campaigns, conversations and delivery reports."},
  {name:"Email Marketing", href:"/solutions/email-marketing", icon:Mail, color:"bg-blue-50 text-blue-700", description:"Configure email senders, build email templates, prepare campaign audiences and review available engagement reports."},
  {name:"AI Voice Calling", href:"/solutions/ai-voice-calling", icon:PhoneCall, color:"bg-violet-50 text-violet-700", description:"Configure AI agents, test conversations, prepare telephone campaigns and review call outcomes and summaries."},
];

export function ChannelOverview({ standalone=false }:{ standalone?:boolean }){
 return <section aria-labelledby="channel-overview-title" className="border-y border-slate-100 bg-white"><div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
   <h2 id="channel-overview-title" className="text-3xl font-bold tracking-tight text-slate-950">Customer engagement solutions</h2>
   <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">The SurelySend platform is free for each of these workflows. Live delivery requires suitable provider configuration and permissions, and actual third-party service costs may apply.</p>
   <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
     {channels.map(c=><article key={c.href} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5"><div className={"inline-flex h-11 w-11 items-center justify-center rounded-xl "+c.color}><c.icon size={23} aria-hidden="true"/></div><h3 className="mt-4 text-lg font-bold text-slate-950">{c.name}</h3><p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{c.description}</p><Link href={c.href} className="mt-5 font-semibold text-emerald-700 underline underline-offset-4">Explore {c.name}</Link></article>)}
     <article className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5"><div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-pink-50 text-pink-700"><Camera size={23} aria-hidden="true"/></div><p className="mt-4 text-xs font-semibold text-slate-600">Planned · Not available yet</p><h3 className="mt-1 text-lg font-bold text-slate-950">Instagram integration</h3><p className="mt-2 text-sm leading-6 text-slate-600">Planned customer enquiry and direct-message workflows, subject to supported platform capabilities and required permissions. No launch date is confirmed.</p></article>
   </div>
   <p className="mt-5 text-sm text-slate-600">No SurelySend subscription or platform fee. <Link href="/pricing" className="font-semibold text-emerald-700 underline underline-offset-4">See pricing and provider costs</Link>.</p>
   {!standalone && <Link href="/solutions" className="mt-5 inline-flex font-semibold text-emerald-700 underline underline-offset-4">Compare business solutions</Link>}
 </div></section>;
}
