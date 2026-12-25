"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContentBatch2 } from "@/lib/tool-seo-data";
import { Percent, RotateCcw } from "lucide-react";

type Mode = "percent-of" | "what-percent" | "change" | "increase-decrease";
const initial = { mode: "percent-of" as Mode, a: "20", b: "500", operation: "increase" as "increase" | "decrease" };
const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });
const fmt = (value: number) => Number.isFinite(value) ? numberFormat.format(value) : "—";
const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function PercentageCalculator() {
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [a, setA] = useState(initial.a);
  const [b, setB] = useState(initial.b);
  const [operation, setOperation] = useState(initial.operation);

  const result = useMemo(() => {
    const x = Number(a);
    const y = Number(b);
    if (!a.trim() || !b.trim() || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    switch (mode) {
      case "percent-of": return { value: x * y / 100, formula: `${fmt(x)}% of ${fmt(y)}`, detail: `(${fmt(x)} ÷ 100) × ${fmt(y)}` };
      case "what-percent": return y === 0 ? null : { value: x / y * 100, formula: `${fmt(x)} is what percent of ${fmt(y)}?`, detail: `(${fmt(x)} ÷ ${fmt(y)}) × 100`, suffix: "%" };
      case "change": return x === 0 ? null : { value: (y - x) / Math.abs(x) * 100, formula: `Percentage change from ${fmt(x)} to ${fmt(y)}`, detail: `(${fmt(y)} − ${fmt(x)}) ÷ |${fmt(x)}| × 100`, suffix: "%" };
      case "increase-decrease": return { value: operation === "increase" ? x * (1 + y / 100) : x * (1 - y / 100), formula: `${operation === "increase" ? "Increase" : "Decrease"} ${fmt(x)} by ${fmt(y)}%`, detail: `${fmt(x)} × (1 ${operation === "increase" ? "+" : "−"} ${fmt(y)} ÷ 100)` };
    }
  }, [mode, a, b, operation]);

  const labels: Record<Mode, [string, string]> = {
    "percent-of": ["Percentage (%)", "Value"],
    "what-percent": ["Part", "Total"],
    change: ["Original Value", "New Value"],
    "increase-decrease": ["Original Value", "Percentage (%)"],
  };
  const modes: { id: Mode; title: string; description: string }[] = [
    { id: "percent-of", title: "Percentage of a Number", description: "What is 20% of 500?" },
    { id: "what-percent", title: "Find Percentage", description: "100 is what % of 500?" },
    { id: "change", title: "Percentage Change", description: "Increase or decrease between values" },
    { id: "increase-decrease", title: "Increase / Decrease", description: "Adjust a number by a percentage" },
  ];
  const selectMode = (next: Mode) => {
    setMode(next);
    if (next === "percent-of") { setA("20"); setB("500"); }
    if (next === "what-percent") { setA("100"); setB("500"); }
    if (next === "change") { setA("500"); setB("600"); }
    if (next === "increase-decrease") { setA("500"); setB("20"); }
  };
  const reset = () => { setMode(initial.mode); setA(initial.a); setB(initial.b); setOperation(initial.operation); };

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Percent size={18} /> Free Tools / Utility</div>
          <h1 className="text-3xl font-bold text-slate-900">Percentage Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">Calculate percentages, percentage changes, and percentage increases or decreases instantly.</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-3">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Calculation Type</h2>
              <button type="button" onClick={reset} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RotateCcw size={15} /> Reset</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {modes.map((item) => (
                <button type="button" key={item.id} onClick={() => selectMode(item.id)} aria-pressed={mode === item.id} className={`rounded-xl border p-4 text-left transition ${mode === item.id ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-200" : "border-slate-200 hover:bg-slate-50"}`}>
                  <span className="block text-sm font-bold text-slate-900">{item.title}</span>
                  <span className="mt-1 block text-xs text-slate-500">{item.description}</span>
                </button>
              ))}
            </div>
            {mode === "increase-decrease" && (
              <div className="mt-6">
                <label htmlFor="operation" className="mb-1.5 block text-sm font-semibold text-slate-700">Operation</label>
                <select id="operation" className={inputClass} value={operation} onChange={(event) => setOperation(event.target.value as "increase" | "decrease")}>
                  <option value="increase">Increase</option><option value="decrease">Decrease</option>
                </select>
              </div>
            )}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="value-a" className="mb-1.5 block text-sm font-semibold text-slate-700">{labels[mode][0]}</label><input id="value-a" type="number" step="any" className={inputClass} value={a} onChange={(event) => setA(event.target.value)} /></div>
              <div><label htmlFor="value-b" className="mb-1.5 block text-sm font-semibold text-slate-700">{labels[mode][1]}</label><input id="value-b" type="number" step="any" className={inputClass} value={b} onChange={(event) => setB(event.target.value)} /></div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">All results update automatically. Percentage change uses the absolute original value as the denominator; a zero original value is undefined.</p>
          </section>
          <section className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <p className="text-sm font-semibold text-emerald-700">Result</p>
              <p className="mt-3 break-words text-4xl font-bold tracking-tight text-slate-900">{result ? `${fmt(result.value)}${result.suffix ?? ""}` : "—"}</p>
              <p className="mt-3 text-sm text-slate-600">{result?.formula ?? "Enter valid values to calculate."}</p>
              {mode === "change" && result && <p className="mt-2 text-sm font-medium text-emerald-700">{result.value > 0 ? "Increase" : result.value < 0 ? "Decrease" : "No change"}</p>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-bold text-slate-900">How It&apos;s Calculated</h2>
              <p className="mt-3 break-words text-sm leading-7 text-slate-600">{result?.detail ?? "The calculation will appear here."}</p>
              <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">Useful for pricing, exams, business calculations, growth comparisons and everyday percentages.</div>
            </div>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="Percentage Calculator" data={financeToolContentBatch2["percentage-calculator"]} />
      </div>
    </main>
  );
}
