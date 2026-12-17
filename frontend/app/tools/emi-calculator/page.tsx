"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Calculator, RotateCcw, IndianRupee } from "lucide-react";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

const fieldClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function EMICalculator() {
  const [principal, setPrincipal] = useState("500000");
  const [annualRate, setAnnualRate] = useState("10");
  const [tenure, setTenure] = useState("5");
  const [tenureUnit, setTenureUnit] = useState<"years" | "months">("years");
  const [processingFee, setProcessingFee] = useState("0");

  const result = useMemo(() => {
    const p = Math.max(0, Number(principal) || 0);
    const annual = Math.max(0, Number(annualRate) || 0);
    const count = Math.max(0, Number(tenure) || 0);
    const months = Math.round(tenureUnit === "years" ? count * 12 : count);
    const fee = Math.max(0, Number(processingFee) || 0);
    const monthlyRate = annual / 1200;
    let emi = 0;
    if (months > 0 && p > 0) {
      if (monthlyRate === 0) emi = p / months;
      else {
        const factor = Math.pow(1 + monthlyRate, months);
        emi = (p * monthlyRate * factor) / (factor - 1);
      }
    }
    const totalPayment = emi * months;
    const totalInterest = Math.max(0, totalPayment - p);
    const schedule: { month: number; emi: number; principalPaid: number; interestPaid: number; balance: number }[] = [];
    let balance = p;
    for (let month = 1; month <= months && month <= 600; month++) {
      const interestPaid = balance * monthlyRate;
      const principalPaid = Math.min(balance, Math.max(0, emi - interestPaid));
      balance = Math.max(0, balance - principalPaid);
      schedule.push({ month, emi: principalPaid + interestPaid, principalPaid, interestPaid, balance });
    }
    return { p, months, emi, totalPayment, totalInterest, fee, totalCost: totalPayment + fee, schedule, valid: months > 0 && p > 0 && Number.isFinite(emi) };
  }, [principal, annualRate, tenure, tenureUnit, processingFee]);

  const reset = () => {
    setPrincipal("500000"); setAnnualRate("10"); setTenure("5"); setTenureUnit("years"); setProcessingFee("0");
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600"><Calculator size={17} /> Free Financial Tools</p>
            <h1 className="text-3xl font-bold text-slate-900">EMI Calculator</h1>
            <p className="mt-2 text-sm text-slate-500">Calculate monthly loan instalments, interest and repayment schedule.</p>
          </div>
          <button type="button" onClick={reset} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"><RotateCcw size={16} /> Reset</button>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="mb-6 text-lg font-bold text-slate-900">Loan Details</h2>
            <div className="space-y-5">
              <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Loan Amount (₹)</span><input aria-label="Loan Amount" className={fieldClass} type="number" min="0" step="1000" value={principal} onChange={(e) => setPrincipal(e.target.value)} /></label>
              <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Annual Interest Rate (%)</span><input aria-label="Annual Interest Rate" className={fieldClass} type="number" min="0" step="0.1" value={annualRate} onChange={(e) => setAnnualRate(e.target.value)} /></label>
              <div><span className="mb-2 block text-sm font-semibold text-slate-700">Loan Tenure</span><div className="grid grid-cols-2 gap-3"><input aria-label="Loan Tenure" className={fieldClass} type="number" min="0" step="1" value={tenure} onChange={(e) => setTenure(e.target.value)} /><select aria-label="Tenure Unit" className={fieldClass} value={tenureUnit} onChange={(e) => setTenureUnit(e.target.value as "years" | "months")}><option value="years">Years</option><option value="months">Months</option></select></div></div>
              <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Processing Fee (₹, optional)</span><input aria-label="Processing Fee" className={fieldClass} type="number" min="0" step="1" value={processingFee} onChange={(e) => setProcessingFee(e.target.value)} /></label>
            </div>
            <p className="mt-6 text-xs leading-5 text-slate-500">Assumes a fixed annual interest rate and monthly reducing-balance repayment. Processing fee is added separately and does not affect the EMI.</p>
          </section>

          <section className="space-y-5 lg:col-span-3">
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><IndianRupee size={17} /> Monthly EMI</div>
              <p className="mt-2 break-words text-4xl font-extrabold text-slate-900">{result.valid ? money(result.emi) : "—"}</p>
              <p className="mt-2 text-sm text-slate-500">{result.valid ? `${result.months} monthly instalments` : "Enter a positive loan amount and tenure."}</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[
                  ["Principal Amount", result.p],
                  ["Total Interest", result.totalInterest],
                  ["Total Repayment", result.totalPayment],
                  ["Processing Fee", result.fee],
                  ["Total Cost Including Fee", result.totalCost],
                ].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-900">{result.valid ? money(Number(value)) : "—"}</p></div>)}
              </div>
              {result.valid && result.totalPayment > 0 && <div className="mt-6"><div className="mb-2 flex justify-between text-xs text-slate-500"><span>Principal {((result.p / result.totalPayment) * 100).toFixed(1)}%</span><span>Interest {((result.totalInterest / result.totalPayment) * 100).toFixed(1)}%</span></div><div className="flex h-3 overflow-hidden rounded-full bg-slate-200"><div className="bg-emerald-600" style={{ width: `${(result.p / result.totalPayment) * 100}%` }} /><div className="flex-1 bg-amber-400" /></div></div>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Amortization Schedule</h2>
              <p className="mt-1 text-xs text-slate-500">Month-by-month principal, interest and remaining balance.</p>
              {result.months > 600 && <p className="mt-3 text-xs text-amber-700">Showing the first 600 months only.</p>}
              <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[540px] text-left text-xs sm:text-sm"><thead className="sticky top-0 bg-slate-100 text-slate-600"><tr><th className="px-3 py-3">Month</th><th className="px-3 py-3 text-right">EMI</th><th className="px-3 py-3 text-right">Principal</th><th className="px-3 py-3 text-right">Interest</th><th className="px-3 py-3 text-right">Balance</th></tr></thead><tbody>{result.schedule.map((row) => <tr key={row.month} className="border-t border-slate-100"><td className="px-3 py-3">{row.month}</td><td className="px-3 py-3 text-right">{money(row.emi)}</td><td className="px-3 py-3 text-right">{money(row.principalPaid)}</td><td className="px-3 py-3 text-right">{money(row.interestPaid)}</td><td className="px-3 py-3 text-right">{money(row.balance)}</td></tr>)}</tbody></table>
                {!result.valid && <p className="p-5 text-center text-sm text-slate-500">Enter valid loan details to see the schedule.</p>}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
