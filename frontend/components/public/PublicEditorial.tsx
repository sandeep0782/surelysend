import Link from "next/link";
import { publicGuides } from "@/lib/public-guides";

const card = "rounded-xl border border-slate-200 bg-white p-5";
const link = "font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-900";
const wrap = "mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16";

const workflows = [
 {title:"Evaluate a marketplace listing", detail:"Start with landed product cost and actual fees. Compare the expected contribution after returned shipments, then check the sales volume needed to cover fixed overhead.", links:[["Seller profit","/tools/marketplace-profit-calculator"],["Break-even","/tools/break-even-calculator"],["Order profit guide","/guides/marketplace-order-profit"]]},
 {title:"Price a product without mixing tax and margin",detail:"Establish whether your price includes GST. Calculate the selling price or margin on a consistent cost basis, and compare the tax calculation with your invoice.",links:[["Profit margin","/tools/profit-margin-calculator"],["Reverse GST","/tools/reverse-gst"],["Pricing guide","/guides/pricing-margin-and-markup"]]},
 {title:"Prepare files for work or dispatch",detail:"Choose a resize, compression or PDF operation for the actual destination requirement. Inspect product detail, page size and order, and verify a physical label before printing a batch.",links:[["Image resizer","/tools/image-resizer"],["Label cropper","/tools/flipkart-label-cropper"],["Shipping label guide","/guides/shipping-label-print-check"]]},
 {title:"Compare everyday financial scenarios",detail:"Use an EMI estimate to compare loan terms and total interest, or an SIP estimate to understand how contributions and an assumed return affect projections. Neither is a loan offer or guaranteed return.",links:[["EMI calculator","/tools/emi-calculator"],["SIP calculator","/tools/sip-calculator"],["FD calculator","/tools/fd-calculator"]]},
];

export function HomeUseCases(){
 return <section className={wrap} aria-labelledby="workflows-title">
   <h2 id="workflows-title" className="text-3xl font-bold tracking-tight text-slate-950">Choose tools by the task you need to complete</h2>
   <p className="mt-3 max-w-3xl leading-7 text-slate-600">A calculator is most useful when the inputs come from real records and the output leads to a clear next step. Here are ways to combine SurelySend tools in everyday work.</p>
   <div className="mt-7 grid gap-4 md:grid-cols-2">{workflows.map(w=><article key={w.title} className={card}><h3 className="text-lg font-bold">{w.title}</h3><p className="mt-3 leading-7 text-slate-600">{w.detail}</p><ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">{w.links.map(([name,href])=><li key={href}><Link href={href} className={link}>{name}</Link></li>)}</ul></article>)}</div>
 </section>;
}
export function GuidePreview(){
 return <section className="border-y border-slate-100 bg-emerald-50/50"><div className={wrap}>
   <h2 className="text-3xl font-bold tracking-tight text-slate-950">Practical business and tool guides</h2>
   <p className="mt-3 max-w-3xl leading-7 text-slate-600">See worked examples, decision points and checks that connect a tool result with a real business task.</p>
   <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{publicGuides.map(g=><Link key={g.slug} href={"/guides/"+g.slug} className={card+" block hover:border-emerald-400"}><h3 className="font-bold text-emerald-800">{g.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{g.description}</p><span className="mt-4 block text-sm font-semibold text-emerald-700">Read guide →</span></Link>)}</div>
   <Link href="/guides" className={link+" mt-5 inline-block"}>Browse all guides</Link>
 </div></section>;
}
const questions = [
 ["Is SurelySend really free?","Yes. SurelySend charges no subscription, platform or campaign management fee. You pay only actual applicable costs required by connected third-party services, without additional SurelySend markup. Visit the Pricing page for details."],
 ["Do the public tools require a business account?","No. Browse the calculators and utilities directly. The signed-in workspace supports authorised WhatsApp, email and AI voice workflows, subject to configured providers and account access."],
 ["Are the marketplace calculator fees official rates?","No. Enter the fee base, charges and return costs that apply to your own seller account. Example values are illustrative. A profit estimate is different from the actual bank settlement."],
 ["Can I rely on the finance or GST calculations for a formal decision?","Use them to understand arithmetic and compare assumptions. Review the relevant current rules, lender terms or accounting records and seek qualified assistance where needed."],
 ["What happens to files I use with a PDF or image tool?","Many utilities process selected files in your browser. Read the limitations for the specific tool, keep the original and review the output. Ordinary website requests and enabled services may still operate separately."],
 ["Is Instagram integration available now?","No. Instagram integration is planned. The current platform includes WhatsApp, email marketing and AI voice features, subject to channel configuration."],
 ["How do I report an incorrect output or ask about the business platform?","Use the contact page and include the tool URL or feature, your non-confidential example and the expected result. Never send account passwords, OTPs, access tokens or customer lists."],
];
export function HomeQuestions(){
 return <section className={wrap}><h2 className="text-3xl font-bold tracking-tight">Frequently asked questions</h2><div className="mt-5 divide-y divide-slate-200 border-y border-slate-200">{questions.map(([q,a])=><details key={q} className="py-4"><summary className="cursor-pointer font-semibold text-slate-900">{q}</summary><p className="mt-3 max-w-3xl leading-7 text-slate-600">{a}</p></details>)}</div><p className="mt-5 text-sm text-slate-600">Learn more <Link href="/about" className={link}>about SurelySend</Link> or <Link href="/contact" className={link}>contact support</Link>.</p></section>;
}
export function DirectoryGuide(){
 return <section className={wrap}><h2 className="text-2xl font-bold tracking-tight">Find the right calculator or utility</h2>
  <div className="mt-5 grid gap-4 md:grid-cols-2">{[
    ["Tax, business and marketplace tools","Start with tax-exclusive values where appropriate, then enter actual selling, procurement and fulfilment costs. Marketplace tools estimate contribution rather than guaranteeing payment. Verify classifications and applicable tax rates yourself.","/guides/marketplace-order-profit","Marketplace order profit"],
    ["Savings, loans and salary tools","Use the stated time period, rate and input assumptions. Compare total interest or projected value as well as the monthly amount. Estimates do not incorporate every fee, tax or payroll rule.","/tools/emi-calculator","Explore the EMI calculator"],
    ["PDF and image utilities","Choose a tool based on the operation: merge, split, resize, crop, compress or convert. Retain the original and verify the final format, dimensions and quality before submission.","/guides/document-and-image-workflow","Document and image guide"],
    ["Text, developer and marketing utilities","Use test data to inspect output formats and prepare responsible messages. Avoid entering private access tokens, sensitive contact information or credentials. Validate generated snippets in the destination application.","/guides/responsible-customer-messaging","Responsible messaging guide"]
  ].map(([title,body,href,label])=><article key={title} className={card}><h3 className="font-bold">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{body}</p><Link href={href} className={link+" mt-3 inline-block text-sm"}>{label}</Link></article>)}</div>
  <p className="mt-6 leading-7 text-slate-600">Every available tool has guidance and related resources. Check the example and limitations before relying on an output. See all <Link href="/guides" className={link}>practical guides</Link> or <Link href="/contact" className={link}>report a problem</Link>.</p>
 </section>;
}
export function RelatedGuides({slug}:{slug:string}){
 const matched=publicGuides.filter(g=>g.tools.includes(slug));
 if(!matched.length)return null;
 return <section className="space-y-3 text-sm leading-7 text-slate-700"><h2 className="text-xl font-semibold text-slate-900">Apply this tool to a practical workflow</h2><ul className="space-y-2">{matched.map(g=><li key={g.slug}><Link href={"/guides/"+g.slug} className={link}>{g.title}</Link><p className="text-slate-600">{g.description}</p></li>)}</ul></section>;
}
