"use client";

import { useMemo, useState } from "react";
import { ArrowDownToLine, RotateCcw, Target, TrendingUp } from "lucide-react";
import { projectSip, monthlyForGoal, sipCsv, type SipPlan } from "./sip-math";

const money = (n: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(n);
const compact = (n: number) => new Intl.NumberFormat("en-IN", {
  notation: "compact", maximumFractionDigits: 1,
}).format(n);
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600";
const defaults = { monthly: "5000", years: "10", annualReturn: "12", stepUp: "0", inflation: "6", initial: "0", target: "2500000" };
type Fields = typeof defaults;
type Mode = "projection" | "goal";

function Field({ label, value, onChange, min, max, step = "any", help }: {
  label: string; value: string; onChange: (v: string) => void; min: number; max: number; step?: string; help?: string;
}) {
  return <label className="block min-w-0">
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    <input type="number" inputMode="decimal" className={input} value={value} min={min} max={max} step={step} onChange={e => onChange(e.target.value)} />
    {help && <span className="mt-1 block text-xs leading-relaxed text-slate-500">{help}</span>}
  </label>;
}
function Metric({ label, value, tone }: { label: string; value: string; tone?: "red" | "green" }) {
  return <div className="min-w-0 rounded-xl bg-slate-50 p-4">
    <p className="text-xs font-medium text-slate-600">{label}</p>
    <p className={`mt-1 break-words text-lg font-semibold tabular-nums ${tone === "red" ? "text-red-700" : tone === "green" ? "text-emerald-800" : "text-slate-900"}`}>{value}</p>
  </div>;
}
const th = "whitespace-nowrap px-3 py-3 text-right text-xs font-semibold text-slate-600";
const td = "whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-700";

export default function SipCalculator() {
  const [fields, setFields] = useState<Fields>(defaults);
  const [mode, setMode] = useState<Mode>("projection");
  const [timing, setTiming] = useState<SipPlan["timing"]>("end");
  const [today, setToday] = useState(true);
  const [frequency, setFrequency] = useState<"yearly" | "monthly">("yearly");
  const change = (key: keyof Fields, value: string) => setFields(f => ({ ...f, [key]: value }));

  const model = useMemo(() => {
    const n = (key: keyof Fields, fallback?: number) => fields[key].trim() ? Number(fields[key]) : (fallback ?? NaN);
    const years = n("years");
    const annualReturn = n("annualReturn");
    const stepUp = n("stepUp", 0);
    const inflation = n("inflation", 0);
    const initial = n("initial", 0);
    const error = !Number.isInteger(years) || years < 1 || years > 50 ? "Enter a whole number of years from 1 to 50."
      : !Number.isFinite(annualReturn) || annualReturn < -99 || annualReturn > 100 ? "Enter an assumed annual return from −99% to 100%."
      : !Number.isFinite(stepUp) || stepUp < 0 || stepUp > 100 ? "Enter a step-up between 0% and 100%."
      : !Number.isFinite(inflation) || inflation < 0 || inflation > 30 ? "Enter inflation between 0% and 30%."
      : !Number.isFinite(initial) || initial < 0 || initial > 1e9 ? "Enter existing corpus between ₹0 and ₹100 crore." : "";
    if (error) return { error, result: null };
    const base = { years, annualReturn, stepUp, inflation, initial, timing };
    let monthly = n("monthly");
    let target: number | undefined;
    if (mode === "goal") {
      const goal = n("target");
      if (!Number.isFinite(goal) || goal <= 0 || goal > 1e10) return { error: "Enter a positive target up to ₹1,000 crore.", result: null };
      const required = monthlyForGoal(base, goal, today);
      monthly = required.monthly;
      target = required.futureTarget;
    }
    if (!Number.isFinite(monthly) || monthly < 0 || monthly > 1e8) return { error: "The monthly contribution must be between ₹0 and ₹10 crore. For a very large goal, change the assumptions.", result: null };
    if (mode === "projection" && monthly === 0 && initial === 0) return { error: "Enter a positive monthly contribution or an existing corpus.", result: null };

    const plan = { ...base, monthly };
    const result = projectSip(plan);
    const fixed = projectSip({ ...plan, stepUp: 0 });
    const rates = [Math.max(-99, annualReturn - 4), annualReturn, Math.min(100, annualReturn + 4)];
    const scenarios = rates.map(rate => ({ rate, value: projectSip({ ...plan, annualReturn: rate }).value }));
    return { error: "", result, plan, target, fixed, scenarios };
  }, [fields, mode, timing, today]);

  const { result } = model;
  const rows = result ? (frequency === "yearly" ? result.annual : result.rows) : [];
  const sample = result ? result.annual.filter((row, i, all) => i === all.length - 1 || (i + 1) % Math.ceil(all.length / 5) === 0) : [];
  const chartMax = Math.max(1, ...sample.map(row => Math.max(row.invested, row.value)));
  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([sipCsv(result.rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "surelysend-sip-monthly-projection.csv";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="space-y-6">
    <div className="grid items-start gap-5 lg:grid-cols-5">
      <section className={panel + " lg:col-span-2"} aria-labelledby="inputs">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="inputs" className="text-lg font-semibold text-slate-900">Investment details</h2>
          <button type="button" className={button} onClick={() => { setFields(defaults); setMode("projection"); setTiming("end"); setToday(true); setFrequency("yearly"); }}><RotateCcw size={15} /> Reset</button>
        </div>
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {([
            ["projection", "SIP projection", TrendingUp],
            ["goal", "Goal planner", Target],
          ] as const).map(([id, text, Icon]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)} className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-sm font-medium ${mode === id ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-white"}`}><Icon size={15} />{text}</button>)}
        </div>
        <div className="space-y-4">
          {mode === "projection" ? <Field label="Monthly investment (₹)" value={fields.monthly} onChange={v => change("monthly", v)} min={0} max={1e8}/>
            : <>
              <Field label="Target amount (₹)" value={fields.target} onChange={v => change("target", v)} min={1} max={1e10}/>
              <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-700" checked={today} onChange={e => setToday(e.target.checked)}/>Target is in today&apos;s money (adjust for inflation)</label>
            </>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Field label="Annual return assumption (%)" value={fields.annualReturn} onChange={v => change("annualReturn", v)} min={-99} max={100}/>
            <Field label="Duration (years)" value={fields.years} onChange={v => change("years", v)} min={1} max={50} step="1"/>
            <Field label="Annual SIP step-up (%)" value={fields.stepUp} onChange={v => change("stepUp", v)} min={0} max={100} help="Raise the contribution each year."/>
            <Field label="Annual inflation (%)" value={fields.inflation} onChange={v => change("inflation", v)} min={0} max={30} help="Purchasing-power adjustment."/>
          </div>
          <Field label="Existing investment corpus (₹)" value={fields.initial} onChange={v => change("initial", v)} min={0} max={1e9} help="Optional lump sum already invested at the start."/>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Monthly contribution timing</span>
            <select className={input} value={timing} onChange={e => setTiming(e.target.value as SipPlan["timing"])}><option value="end">End of month</option><option value="start">Beginning of month</option></select>
          </label>
        </div>
        {model.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{model.error}</p>}
        <p className="mt-4 text-xs leading-5 text-slate-500">Calculated in your browser. No account or contact details needed. Rate assumptions are not predictions.</p>
      </section>

      <section className={panel + " lg:col-span-3"} aria-labelledby="results">
        <h2 id="results" className="text-lg font-semibold text-slate-900">Estimated results</h2>
        {!result || !model.plan ? <p className="mt-5 text-sm text-slate-600">Enter valid assumptions to calculate a projection.</p> : <>
          <div className="mt-4 rounded-xl bg-emerald-50 p-5" aria-live="polite">
            <p className="text-sm font-medium text-emerald-900">{mode === "goal" ? "Estimated starting monthly SIP" : "Projected future value"}</p>
            <p className="mt-1 break-words text-3xl font-bold tabular-nums text-emerald-950 sm:text-4xl">{money(mode === "goal" ? model.plan.monthly : result.value)}</p>
            <p className="mt-2 text-sm text-emerald-900">{mode === "goal" ? "Rounded up to a whole rupee; step-ups apply from year 2." : `After ${model.plan.years} years, under your selected assumptions.`}</p>
          </div>
          {mode === "goal" && <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Metric label="Future target amount" value={money(model.target ?? 0)}/>
            <Metric label="Projected value at goal date" value={money(result.value)}/>
            {(model.plan.monthly === 0) && <p className="text-sm leading-relaxed text-slate-600 sm:col-span-2">The existing corpus alone reaches the target in this mathematical scenario. Actual outcomes can differ.</p>}
          </div>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Metric label="Total invested (including corpus)" value={money(result.invested)}/>
            <Metric label="Projected gain / loss" value={money(result.gain)} tone={result.gain < 0 ? "red" : "green"}/>
            <Metric label="Value in today's rupees" value={money(result.realValue)}/>
            <Metric label="Final-year monthly contribution" value={money(result.contribution)}/>
          </div>
          <div className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-400"/>Invested: {money(result.invested)}</span>
              <span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${result.gain < 0 ? "bg-red-500" : "bg-emerald-600"}`}/>{result.gain < 0 ? "Value lost" : "Growth"}: {money(Math.abs(result.gain))}</span>
            </div>
            {result.gain >= 0 ? <div role="img" aria-label="Share of invested capital and projected gains" className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              <div className="bg-slate-400" style={{width: `${result.value > 0 ? result.invested / result.value * 100 : 0}%`}}/><div className="flex-1 bg-emerald-600"/>
            </div> : <div role="img" aria-label="Remaining value as a share of invested capital, compared with projected loss" className="flex h-3 overflow-hidden rounded-full bg-red-100"><div className="bg-slate-400" style={{width: `${result.invested > 0 ? result.value / result.invested * 100 : 0}%`}}/><div className="flex-1 bg-red-500"/></div>}
          </div>
          <div className="mt-5 rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-900">Investment vs. projected value</h3>
            <div className="mt-4 space-y-3">
              {sample.map(row => <div key={row.month} className="grid grid-cols-[48px_1fr] items-center gap-2">
                <span className="text-xs text-slate-600">Yr {row.month / 12}</span>
                <div className="space-y-1">
                  {[["Invested", row.invested, "bg-slate-400"], ["Projected", row.value, "bg-emerald-600"]].map(([label, amount, color]) => <div key={String(label)} className="flex items-center gap-2"><div className="relative h-2 min-w-0 flex-1 rounded-full bg-slate-100" role="img" aria-label={String(label) + " " + money(Number(amount))}><div className={`h-2 rounded-full ${color}`} style={{width: `${Number(amount) / chartMax * 100}%`}}/></div><span className="w-20 shrink-0 text-right text-xs tabular-nums text-slate-600" title={money(Number(amount))}>{compact(Number(amount))}</span></div>)}
                </div>
              </div>)}
            </div>
            <p className="mt-3 text-xs text-slate-500">Grey: cumulative investment. Green: projected account value. INR, compact notation. See the schedule for exact displayed amounts.</p>
          </div>
        </>}
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">Mutual fund and other market-linked investments can lose value. This is a constant-return illustration, not a guaranteed maturity amount or a recommendation. Taxes and transaction or exit charges are not modelled.</p>
      </section>
    </div>
    {result && model.plan && model.fixed && model.scenarios && <div className="grid gap-5 lg:grid-cols-2">
      <section className={panel} aria-labelledby="scenarios">
        <h2 id="scenarios" className="text-lg font-semibold">Return sensitivity</h2>
        <p className="mt-1 text-sm text-slate-600">Same contribution plan and timing; change only the annual return assumption.</p>
        <div className="mt-4 divide-y divide-slate-100">
          {model.scenarios.map((s, i) => <div key={i} className={`flex flex-wrap justify-between gap-2 px-2 py-3 text-sm ${i === 1 ? "rounded-lg bg-emerald-50 font-semibold" : ""}`}><span>{["Lower", "Selected", "Higher"][i]} assumption · {s.rate.toFixed(2)}%</span><strong className="tabular-nums">{money(s.value)}</strong></div>)}
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">Illustrative changes of −4 and +4 percentage points, limited to the calculator&apos;s rate range. These are not confidence intervals or worst/best outcomes.</p>
      </section>
      <section className={panel} aria-labelledby="stepup-comparison">
        <h2 id="stepup-comparison" className="text-lg font-semibold">Fixed SIP vs. annual step-up</h2>
        <p className="mt-1 text-sm text-slate-600">Compare plans starting with the same amount and return assumption.</p>
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm"><thead className="bg-slate-100"><tr><th scope="col" className="px-3 py-3 text-left text-xs">Metric</th><th scope="col" className={th}>Fixed SIP</th><th scope="col" className={th}>With step-up</th></tr></thead><tbody className="divide-y divide-slate-100">
            {[
              ["Invested", model.fixed.invested, result.invested],
              ["Projected value", model.fixed.value, result.value],
              ["Gain / loss", model.fixed.gain, result.gain],
              ["Final monthly SIP", model.fixed.contribution, result.contribution],
            ].map(([name, a, b]) => <tr key={String(name)}><th scope="row" className="px-3 py-3 text-left font-medium">{name}</th><td className={td}>{money(Number(a))}</td><td className={td}>{money(Number(b))}</td></tr>)}
          </tbody></table>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">A higher step-up requires more contributions. The difference in projected value is not purely investment gain.</p>
      </section>
    </div>}
    <section className={panel} aria-labelledby="schedule">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="schedule" className="text-lg font-semibold">Investment growth schedule</h2><p className="mt-1 text-sm text-slate-600">View contribution amounts, gains or losses, and purchasing power.</p></div>
        <button type="button" disabled={!result} className={button + " disabled:opacity-50"} onClick={download}><ArrowDownToLine size={16}/> Download monthly CSV</button>
      </div>
      <div className="my-4 flex w-fit rounded-lg border border-slate-200 p-1">
        {(["yearly", "monthly"] as const).map(f => <button key={f} type="button" className={`rounded-md px-4 py-2 text-sm font-medium capitalize ${frequency === f ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-slate-50"}`} aria-pressed={frequency === f} onClick={() => setFrequency(f)}>{f}</button>)}
      </div>
      {result ? <div className="max-h-[440px] overflow-auto rounded-xl border border-slate-200" tabIndex={0} aria-label="Investment growth table">
        <table className="w-full text-sm">
          <caption className="sr-only">Nominal invested capital, projected value and real purchasing power by period.</caption>
          <thead className="sticky top-0 z-10 bg-slate-100"><tr>{[frequency === "yearly" ? "Year" : "Month", "Monthly SIP", "Total invested", "Gain / loss", "Projected value", "Today's value"].map((t, i) => <th key={t} scope="col" className={i ? th : th.replace("text-right", "text-left")}>{t}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.month}><th scope="row" className="px-3 py-3 text-left font-medium">{frequency === "yearly" ? row.month / 12 : row.month}</th>{[row.contribution, row.invested, row.gain, row.value, row.realValue].map((n, i) => <td key={i} className={td}>{money(n)}</td>)}</tr>)}</tbody>
        </table>
      </div> : <p className="text-sm text-slate-600">Enter valid assumptions to see your schedule.</p>}
      <p className="mt-3 text-xs text-slate-500">Values are displayed to the nearest rupee; CSV uses two decimal places. The yearly view shows the closing month of each year. Invested capital includes the initial corpus.</p>
    </section>
  </div>;
}
