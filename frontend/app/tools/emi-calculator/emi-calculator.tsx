"use client";

import { useMemo, useState } from "react";
import { Download, RotateCcw, ArrowRightLeft } from "lucide-react";
import { calculateLoan, annualSchedule, scheduleCsv, type Loan } from "./emi-math";

const money = (n: number) => n.toLocaleString("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const input = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600";
type Fields = { amount: string; rate: string; term: string; unit: "years" | "months"; fee: string; extra: string };
const defaults: Fields = { amount: "500000", rate: "10", term: "5", unit: "years", fee: "0", extra: "0" };
const comparisonDefaults: Fields = { ...defaults, rate: "9", term: "5", fee: "5000" };

function parseFields(f: Fields): { loan: Loan | null; error: string } {
  const principal = f.amount.trim() ? Number(f.amount) : NaN;
  const annualRate = f.rate.trim() ? Number(f.rate) : NaN;
  const term = f.term.trim() ? Number(f.term) : NaN;
  const months = term * (f.unit === "years" ? 12 : 1);
  const fee = Number(f.fee || "0");
  const extra = Number(f.extra || "0");
  if (!Number.isFinite(principal) || principal < 1 || principal > 1e9) return { loan: null, error: "Enter a loan amount between ₹1 and ₹100 crore." };
  if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 60) return { loan: null, error: "Enter an annual interest rate from 0% to 60%." };
  if (!Number.isInteger(months) || months < 1 || months > 600) return { loan: null, error: "Enter a tenure of 1–600 whole months (up to 50 years). Use months for partial years." };
  if (!Number.isFinite(fee) || fee < 0 || fee > principal) return { loan: null, error: "The upfront fee must be between ₹0 and the loan amount." };
  if (!Number.isFinite(extra) || extra < 0 || extra > principal) return { loan: null, error: "Extra monthly principal must be between ₹0 and the loan amount." };
  return { loan: { principal, annualRate, months, fee, extra }, error: "" };
}

function NumberField({ label, value, onChange, min = 0, max, step = "any", help }: {
  label: string; value: string; onChange: (s: string) => void; min?: number; max?: number; step?: string; help?: string;
}) {
  return <label className="block min-w-0">
    <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
    <input type="number" inputMode="decimal" className={input} min={min} max={max} step={step} value={value} onChange={e => onChange(e.target.value)} />
    {help && <span className="mt-1 block text-xs leading-relaxed text-slate-500">{help}</span>}
  </label>;
}

function Tenure({ fields, set, label = "Loan tenure" }: { fields: Fields; set: (patch: Partial<Fields>) => void; label?: string }) {
  return <div>
    <label className="mb-1.5 block text-sm font-medium text-slate-700">{label}
      <input type="number" className={input + " mt-1.5"} min={1} max={fields.unit === "years" ? 50 : 600} step="1" value={fields.term} onChange={e => set({ term: e.target.value })} />
    </label>
    <select aria-label={label + " unit"} className={input} value={fields.unit} onChange={e => {
      const unit = e.target.value as Fields["unit"];
      const n = Number(fields.term);
      const converted = unit === "months" ? n * 12 : n / 12;
      set({ unit, term: fields.term && Number.isInteger(converted) ? String(converted) : "" });
    }}>
      <option value="years">Years</option><option value="months">Months</option>
    </select>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-xl bg-slate-50 p-3.5">
    <p className="text-xs font-medium text-slate-600">{label}</p>
    <p className="mt-1 break-words text-lg font-semibold tabular-nums text-slate-900">{value}</p>
  </div>;
}

const th = "whitespace-nowrap px-3 py-3 text-right text-xs font-semibold text-slate-600";
const td = "whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-700";

export default function EmiCalculator() {
  const [fields, setFields] = useState<Fields>(defaults);
  const [offer, setOffer] = useState<Fields>(comparisonDefaults);
  const [view, setView] = useState<"monthly" | "yearly">("yearly");
  const [compare, setCompare] = useState(false);
  const [schedulePlan, setSchedulePlan] = useState<"base" | "extra">("extra");
  const patch = (p: Partial<Fields>) => setFields(f => ({ ...f, ...p }));
  const patchOffer = (p: Partial<Fields>) => setOffer(f => ({ ...f, ...p }));
  const parsed = useMemo(() => parseFields(fields), [fields]);
  const loan = parsed.loan;
  const baseline = useMemo(() => loan ? calculateLoan({ ...loan, extra: 0 }) : null, [loan]);
  const plan = useMemo(() => loan ? calculateLoan(loan) : null, [loan]);
  const alternative = useMemo(() => parseFields({ ...offer, amount: fields.amount, extra: "0" }), [offer, fields.amount]);
  const other = useMemo(() => alternative.loan ? calculateLoan(alternative.loan) : null, [alternative]);
  const selected = schedulePlan === "base" ? baseline : plan;
  const rows = selected ? (view === "yearly" ? annualSchedule(selected.schedule) : selected.schedule) : [];

  function download() {
    if (!selected) return;
    const url = URL.createObjectURL(new Blob([scheduleCsv(selected.schedule)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "surelysend-emi-" + (schedulePlan === "base" ? "original" : "repayment") + "-schedule.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const principalPct = loan && plan ? loan.principal / plan.totalOutlay * 100 : 0;
  const interestPct = plan ? plan.totalInterest / plan.totalOutlay * 100 : 0;

  return <div className="space-y-6">
    <div className="grid items-start gap-5 lg:grid-cols-5">
      <section className={panel + " lg:col-span-2"} aria-labelledby="loan-details">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="loan-details" className="text-lg font-semibold text-slate-900">Loan details</h2>
          <button type="button" className={button} onClick={() => { setFields(defaults); setOffer(comparisonDefaults); setView("yearly"); setCompare(false); setSchedulePlan("extra"); }}><RotateCcw size={15} /> Reset</button>
        </div>
        <div className="space-y-4">
          <NumberField label="Loan amount (₹)" value={fields.amount} onChange={amount => patch({ amount })} min={1} max={1e9} />
          <NumberField label="Annual interest rate (%)" value={fields.rate} onChange={rate => patch({ rate })} max={60} />
          <Tenure fields={fields} set={patch} />
          <NumberField label="Upfront fees (₹)" value={fields.fee} onChange={fee => patch({ fee })} help="Include processing fees, applicable tax and other known upfront charges. Not added to the loan." />
          <NumberField label="Extra monthly principal (₹)" value={fields.extra} onChange={extra => patch({ extra })} help="Optional. Extra repayment after each regular EMI, starting in month one." />
        </div>
        <div className="mt-4 text-xs leading-relaxed text-slate-500">Your calculator inputs are processed in your browser. No sign-in is needed.</div>
        {parsed.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{parsed.error}</p>}
      </section>

      <section className={panel + " lg:col-span-3"} aria-labelledby="loan-results">
        <h2 id="loan-results" className="text-lg font-semibold text-slate-900">Your estimated repayment</h2>
        {loan && baseline && plan ? <>
          <div aria-live="polite" className="mt-4 rounded-xl bg-emerald-50 p-5">
            <p className="text-sm font-medium text-emerald-900">Regular monthly EMI</p>
            <p className="mt-1 break-words text-3xl font-bold tabular-nums text-emerald-950 sm:text-4xl">{money(plan.emi)}</p>
            <p className="mt-2 text-sm text-emerald-900">{plan.monthsPaid} monthly payments estimated{loan.extra > 0 ? " with extra principal" : ""}. The last payment may differ.</p>
          </div>
          {loan.extra > 0 && <p className="mt-3 text-sm text-slate-700">Planned monthly budget: <strong>{money(plan.emi + loan.extra)}</strong> until the final payment.</p>}
          <div className="my-5 flex flex-col items-center gap-6 sm:flex-row">
            <div role="img" aria-label={`Repayment allocation: principal ${principalPct.toFixed(1)}%, interest ${interestPct.toFixed(1)}%, fees ${(100 - principalPct - interestPct).toFixed(1)}%`} className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#059669 0% ${principalPct}%, #f59e0b ${principalPct}% ${principalPct + interestPct}%, #94a3b8 ${principalPct + interestPct}% 100%)` }}>
              <div className="grid h-25 w-25 place-items-center rounded-full bg-white text-center text-xs font-medium text-slate-600"><span>Principal<br/><strong className="text-lg text-slate-900">{principalPct.toFixed(1)}%</strong></span></div>
            </div>
            <dl className="w-full space-y-3 text-sm">
              {([["Principal", loan.principal, "bg-emerald-600"], ["Interest", plan.totalInterest, "bg-amber-500"], ["Upfront fees", loan.fee, "bg-slate-400"]] as const).map(([label, value, color]) => <div key={label} className="flex flex-wrap justify-between gap-2"><dt className="flex items-center gap-2 text-slate-600"><span className={`h-3 w-3 rounded-full ${color}`} />{label}</dt><dd className="font-semibold tabular-nums">{money(value)}</dd></div>)}
            </dl>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Metric label="Total loan repayments" value={money(plan.totalRepayment)} />
            <Metric label="Total cash outlay including fees" value={money(plan.totalOutlay)} />
            <Metric label="Total interest" value={money(plan.totalInterest)} />
            <Metric label="Repayment duration" value={`${plan.monthsPaid} months`} />
          </div>
          {loan.extra > 0 && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <h3 className="font-semibold text-emerald-950">Impact of monthly prepayments</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Metric label="Estimated interest saved" value={money(Math.max(0, baseline.totalInterest - plan.totalInterest))} />
              <Metric label="Months saved" value={String(baseline.monthsPaid - plan.monthsPaid)} />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-emerald-900">Original interest: {money(baseline.totalInterest)}. Actual extra principal paid: {money(plan.totalExtra)}. Assumes no prepayment charge and unchanged regular EMI.</p>
          </div>}
        </> : <p className="mt-5 text-sm text-slate-600">Enter valid loan details to calculate your EMI and schedule.</p>}
      </section>
    </div>

    <section className={panel} aria-labelledby="schedule-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="schedule-heading" className="text-lg font-semibold text-slate-900">Repayment schedule</h2><p className="mt-1 text-sm text-slate-600">See how each payment reduces your loan balance.</p></div>
        <button type="button" onClick={download} disabled={!selected} className={button + " disabled:opacity-50"}><Download size={16} /> Download monthly CSV</button>
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <div aria-label="Schedule frequency" className="flex rounded-lg border border-slate-200 p-1">
          {(["yearly", "monthly"] as const).map(v => <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-md px-4 py-2 text-sm font-medium capitalize ${view === v ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-slate-50"}`}>{v}</button>)}
        </div>
        {loan && loan.extra > 0 && <label className="flex items-center gap-2 text-sm text-slate-600">Plan<select className={input.replace("w-full", "w-auto")} value={schedulePlan} onChange={e => setSchedulePlan(e.target.value as typeof schedulePlan)}><option value="extra">With extra payments</option><option value="base">Original loan</option></select></label>}
      </div>
      {selected ? <div className="max-h-[440px] overflow-auto rounded-xl border border-slate-200" tabIndex={0} aria-label="Repayment schedule table">
        <table className="w-full text-sm">
          <caption className="sr-only">{view === "yearly" ? "Annual" : "Monthly"} repayment, principal, interest, extra principal and closing balance in rupees.</caption>
          <thead className="sticky top-0 z-10 bg-slate-100"><tr>{[view === "yearly" ? "Year" : "Month", "Total payment", "Principal", "Interest", "Extra principal¹", "Closing balance"].map((label, i) => <th scope="col" key={label} className={i === 0 ? th.replace("text-right", "text-left") : th}>{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.period} className="hover:bg-emerald-50/50"><th scope="row" className="px-3 py-3 text-left font-medium">{row.period}</th>{[row.payment, row.principal, row.interest, row.extra, row.balance].map((n, i) => <td className={td} key={i}>{money(n)}</td>)}</tr>)}</tbody>
        </table>
      </div> : <p className="text-sm text-slate-600">No schedule available until loan details are valid.</p>}
      <p className="mt-3 text-xs leading-relaxed text-slate-500">¹ Extra principal is already included in the principal and payment columns. Upfront fees are excluded from the schedule. Display values are rounded to two decimals.</p>
    </section>

    <section className={panel} aria-labelledby="compare-heading">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="compare-heading" className="text-lg font-semibold text-slate-900">Compare two loan offers</h2><p className="mt-1 text-sm text-slate-600">Compare the same loan amount with different rates, tenures and upfront fees.</p></div><button type="button" aria-expanded={compare} onClick={() => setCompare(v => !v)} className={button}><ArrowRightLeft size={16}/>{compare ? "Hide comparison" : "Compare offers"}</button></div>
      {compare && <div className="mt-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField label="Offer B annual rate (%)" value={offer.rate} onChange={rate => patchOffer({ rate })} max={60}/>
          <Tenure fields={offer} set={patchOffer} label="Offer B tenure"/>
          <NumberField label="Offer B upfront fees (₹)" value={offer.fee} onChange={fee => patchOffer({ fee })}/>
        </div>
        {alternative.error && <p role="alert" className="text-sm text-red-800">{alternative.error}</p>}
        {baseline && other && loan && alternative.loan && <>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm"><thead className="bg-slate-100"><tr><th scope="col" className="px-3 py-3 text-left">Metric</th><th scope="col" className={th}>Offer A</th><th scope="col" className={th}>Offer B</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {([
                ["Annual interest rate", loan.annualRate.toFixed(2) + "%", alternative.loan.annualRate.toFixed(2) + "%"],
                ["Tenure", loan.months + " months", alternative.loan.months + " months"],
                ["Monthly EMI", money(baseline.emi), money(other.emi)],
                ["Total interest", money(baseline.totalInterest), money(other.totalInterest)],
                ["Upfront fees", money(loan.fee), money(alternative.loan.fee)],
                ["Total cash outlay", money(baseline.totalOutlay), money(other.totalOutlay)],
              ]).map(([label, a, b]) => <tr key={label}><th scope="row" className="px-3 py-3 text-left font-medium text-slate-700">{label}</th><td className={td}>{a}</td><td className={td}>{b}</td></tr>)}
            </tbody></table>
          </div>
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950">{Math.abs(baseline.totalOutlay - other.totalOutlay) < 0.005 ? "Both offers have the same estimated cash outlay." : `Offer ${baseline.totalOutlay < other.totalOutlay ? "A" : "B"} has a lower estimated cash outlay by ${money(Math.abs(baseline.totalOutlay - other.totalOutlay))}.`} A lower outlay is not necessarily the best fit for your monthly budget.</p>
          <p className="text-xs leading-relaxed text-slate-500">Both offers exclude voluntary extra repayments in this comparison. Cash outlay is not APR; use the lender’s Key Facts Statement to compare costs and terms.</p>
        </>}
      </div>}
    </section>
  </div>;
}
