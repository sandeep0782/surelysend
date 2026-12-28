"use client";

import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useMemo, useState } from "react";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Check, Copy, Search, ArrowLeft, Info, PackageSearch } from "lucide-react";

type Classification = {
  code: string;
  type: "HSN" | "SAC";
  description: string;
  keywords: string[];
  note?: string;
};

// Starter examples only. Replace with a maintained, verified classification dataset
// before using this tool for production tax classification.
const CLASSIFICATIONS: Classification[] = [
  { code: "5007", type: "HSN", description: "Woven fabrics of silk or silk waste", keywords: ["silk fabric", "silk textile"] },
  { code: "5208", type: "HSN", description: "Woven fabrics of cotton, containing 85% or more by weight of cotton, weighing not more than 200 g/m²", keywords: ["cotton fabric", "woven cotton"] },
  { code: "5407", type: "HSN", description: "Woven fabrics of synthetic filament yarn", keywords: ["polyester fabric", "synthetic fabric", "saree fabric"] },
  { code: "6109", type: "HSN", description: "T-shirts, singlets and other vests, knitted or crocheted", keywords: ["t-shirt", "tee", "vest"] },
  { code: "6204", type: "HSN", description: "Women's or girls' suits, ensembles, jackets, dresses, skirts, trousers and shorts (not knitted or crocheted)", keywords: ["women trousers", "women dress", "women clothing"] },
  { code: "9983", type: "SAC", description: "Other professional, technical and business services", keywords: ["professional services", "technical services", "consulting"], note: "Broad heading; select the appropriate detailed SAC for the actual service." },
  { code: "9984", type: "SAC", description: "Telecommunications, broadcasting and information supply services", keywords: ["telecom", "information services", "broadcasting"] },
  { code: "9985", type: "SAC", description: "Support services", keywords: ["business support", "support services"] },
  { code: "9965", type: "SAC", description: "Goods transport services", keywords: ["freight", "goods transport", "logistics"] },
];

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function HSNSACFinder() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "HSN" | "SAC">("all");
  const [copied, setCopied] = useState<string | null>(null);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return CLASSIFICATIONS.filter((item) => {
      if (filter !== "all" && item.type !== filter) return false;
      if (!normalized) return true;
      return [item.code, item.type, item.description, ...item.keywords]
        .some((value) => value.toLowerCase().includes(normalized));
    });
  }, [query, filter]);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch {
      setCopied(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Link href="/tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-emerald-700 hover:underline">
          <ArrowLeft size={16} /> Back to Free Tools
        </Link>

        <div className="mb-8 flex items-start gap-4">
          <div className="rounded-2xl bg-emerald-100 p-3 text-emerald-700"><PackageSearch size={26} /></div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">SurelySend · Free Tax Tools</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">HSN/SAC Finder</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Search sample product and service classifications by keyword or code. Verify the detailed classification and current GST rate before invoicing.</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <label htmlFor="hsn-search" className="mb-2 block text-sm font-semibold text-slate-700">Search by product, service or code</label>
          <div className="relative">
            <Search size={19} className="pointer-events-none absolute left-4 top-3.5 text-slate-400" />
            <input id="hsn-search" className={`${inputClass} pl-11`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. cotton fabric, 5208, freight, consulting" autoComplete="off" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2" aria-label="Classification type">
            {(["all", "HSN", "SAC"] as const).map((option) => (
              <button key={option} type="button" onClick={() => setFilter(option)} aria-pressed={filter === option} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filter === option ? "bg-emerald-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                {option === "all" ? "All Codes" : option === "HSN" ? "Products (HSN)" : "Services (SAC)"}
              </button>
            ))}
          </div>
        </section>

        <div className="mt-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Info size={18} className="shrink-0" />
          <p><strong>Starter dataset:</strong> These are illustrative headings, not an exhaustive or live GST database. No GST rate is shown. Confirm applicable 6/8-digit codes, notifications and rates using official sources.</p>
        </div>

        <div className="mb-4 mt-8 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Classification Results</h2>
          <span className="text-sm text-slate-500">{results.length} {results.length === 1 ? "result" : "results"}</span>
        </div>

        {results.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {results.map((item) => (
              <article key={`${item.type}-${item.code}`} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">{item.type}</span>
                    <span className="text-xs text-slate-400">{item.code.length}-digit heading</span>
                  </div>
                  <h3 className="text-2xl font-bold tracking-wide text-slate-900">{item.code}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-700">{item.description}</p>
                  {item.note && <p className="mt-2 text-xs leading-5 text-amber-700">{item.note}</p>}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">Verify before use on an invoice</span>
                  <button type="button" onClick={() => void copyCode(item.code)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" aria-label={`Copy ${item.code}`}>
                    {copied === item.code ? <Check size={15} /> : <Copy size={15} />}
                    {copied === item.code ? "Copied" : "Copy Code"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Search className="mx-auto text-slate-400" size={30} />
            <h3 className="mt-3 font-semibold text-slate-800">No matching sample codes</h3>
            <p className="mt-2 text-sm text-slate-500">Try a broader keyword. The starter dataset contains only a few examples.</p>
            <button type="button" onClick={() => { setQuery(""); setFilter("all"); }} className="mt-4 text-sm font-semibold text-emerald-700 hover:underline">Clear search</button>
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600">
          <h2 className="mb-2 font-bold text-slate-900">About HSN and SAC</h2>
          <p><strong>HSN</strong> is used to classify goods. <strong>SAC</strong> is used to classify services. The appropriate detailed code depends on the specific product or service; the same broad heading may cover multiple classifications.</p>
          <p className="mt-3">For official verification, see the <a className="font-semibold text-emerald-700 underline" href="https://www.gst.gov.in/" target="_blank" rel="noreferrer">GST Portal</a> and <a className="font-semibold text-emerald-700 underline" href="https://cbic-gst.gov.in/" target="_blank" rel="noreferrer">CBIC GST resources</a>.</p>
        </section>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="hsn-sac-finder" />
      </div>
    </main>
  );
}
