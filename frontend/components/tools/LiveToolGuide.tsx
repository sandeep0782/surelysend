import { RelatedGuides } from "@/components/public/PublicEditorial";
import Link from "next/link";
import data from "@/lib/live-tool-editorial-data.json";
import { tools } from "./toolsData";

type Guide = {
  title: string; intro: string; steps: string[]; method: string; formula: string[];
  caption: string; rows: string[][]; interpret: string; check: string[];
  limits: string; faq: string[][]; related: string[]; refs: string[][];
};
const guides: Record<string, Guide> = data;
const heading = "text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl";
const section = "space-y-3 text-sm leading-7 text-slate-700 sm:text-base";
const link = "font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900";

export default function LiveToolGuide({ slug, concise = false }: { slug: string; concise?: boolean }) {
  const guide = guides[slug];
  if (!guide) return null;
  const related = guide.related.map(id => tools.find(t => t.href === "/tools/" + id && t.status === "live")).filter(t => t !== undefined);
  return (
    <article className="mx-auto mt-8 max-w-5xl space-y-7 rounded-2xl border border-slate-200 bg-white p-5 text-slate-700 sm:p-8 print:hidden" aria-label={guide.title}>
      <section className={section}>
        <h2 className={heading}>{guide.title}</h2>
        <p>{guide.intro}</p>
        {!concise && <><h3 className="text-lg font-semibold text-slate-900">How to use this tool</h3>
          <ol className="list-decimal space-y-2 pl-5">{guide.steps.map(step => <li key={step}>{step}</li>)}</ol></>}
      </section>
      {!concise && <section className={section}>
        <h2 className={heading}>How the calculation or process works</h2>
        <p>{guide.method}</p>
        {!!guide.formula.length && <div className="space-y-2 rounded-xl border border-emerald-100 bg-emerald-50 p-4 font-medium text-emerald-950">{guide.formula.map(f => <p key={f} className="break-words">{f}</p>)}</div>}
      </section>}
      <section className={section}>
        <h2 className={heading}>Worked example</h2>
        <p>{guide.caption}</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{guide.caption}</caption>
            <thead className="bg-slate-50"><tr><th scope="col" className="px-4 py-3 text-left font-semibold">Input or measure</th><th scope="col" className="px-4 py-3 text-left font-semibold">Illustrative result</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{guide.rows.map(([a,b]) => <tr key={a}><th scope="row" className="px-4 py-3 text-left font-medium">{a}</th><td className="px-4 py-3 text-left tabular-nums">{b}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{guide.interpret}</p>
      </section>
      <section className={section}>
        <h2 className={heading}>Before relying on the result</h2>
        <ul className="list-disc space-y-2 pl-5">{guide.check.map(item => <li key={item}>{item}</li>)}</ul>
        <p className="rounded-xl bg-slate-50 p-4">{guide.limits}</p>
      </section>
      {!concise && <section className={section}>
        <h2 className={heading}>Frequently asked questions</h2>
        <div className="divide-y divide-slate-200">{guide.faq.map(([q,a]) => <details key={q} className="py-3"><summary className="cursor-pointer font-semibold text-slate-900">{q}</summary><p className="mt-2">{a}</p></details>)}</div>
      </section>}
      {!!guide.refs.length && <section className={section}>
        <h2 className={heading}>Official references</h2>
        <ul className="list-disc space-y-2 pl-5">{guide.refs.map(([label,url]) => <li key={url}><a className={link} href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>
      </section>}
      {!!related.length && <section className={section}>
        <h2 className={heading}>Related tools</h2>
        <div className="grid gap-3 sm:grid-cols-2">{related.map(t => <Link key={t.href} href={t.href} className="rounded-xl border border-slate-200 p-4 hover:border-emerald-400 hover:bg-emerald-50"><span className="font-semibold text-emerald-700">{t.name}</span><span className="mt-1 block text-sm text-slate-600">{t.description}</span></Link>)}</div>
      </section>}
      <RelatedGuides slug={slug}/>
      <p className="border-t border-slate-200 pt-4 text-sm text-slate-600">Found an error or accessibility issue? <Link href="/contact" className={link}>Contact SurelySend</Link>. <Link href="/tools" className={link}>Browse all tools</Link> · <Link href="/privacy-policy" className={link}>Privacy policy</Link> · <Link href="/disclaimer" className={link}>Disclaimer</Link>.</p>
    </article>
  );
}
