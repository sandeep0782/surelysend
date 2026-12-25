"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContent } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
const formatNumber = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

type Frequency = 1 | 2 | 4 | 12 | 365;

export default function CompoundInterestCalculator() {
  const [principal, setPrincipal] = useState("100000");
  const [annualRate, setAnnualRate] = useState("8");
  const [years, setYears] = useState("10");
  const [frequency, setFrequency] = useState<Frequency>(4);
  const [monthlyContribution, setMonthlyContribution] = useState("0");

  const result = useMemo(() => {
    const p = Math.max(0, Number(principal) || 0);
    const rate = Math.max(0, Number(annualRate) || 0) / 100;
    const duration = Math.max(0, Number(years) || 0);
    const contribution = Math.max(0, Number(monthlyContribution) || 0);
    const monthlyRate = Math.pow(1 + rate / frequency, frequency / 12) - 1;
    const totalMonths = Math.floor(duration * 12);
    let balance = p;
    let deposited = p;
    const annualRows: { year: number; invested: number; balance: number; interest: number }[] = [];
    for (let month = 1; month <= totalMonths; month++) {
      balance *= 1 + monthlyRate;
      balance += contribution; // contribution at the end of each month
      deposited += contribution;
      if (month % 12 === 0) {
        annualRows.push({ year: month / 12, invested: deposited, balance, interest: balance - deposited });
      }
    }
    // Handle any fractional year remaining after complete months.
    const remainingYears = duration - totalMonths / 12;
    if (remainingYears > 1e-9) {
      balance *= Math.pow(1 + rate / frequency, frequency * remainingYears);
    }
    return { balance, deposited, interest: balance - deposited, annualRows, monthlyRate, totalMonths };
  }, [principal, annualRate, years, frequency, monthlyContribution]);

  const field = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
  const label = "mb-1.5 block text-sm font-medium text-slate-700";

  function reset() {
    setPrincipal("100000");
    setAnnualRate("8");
    setYears("10");
    setFrequency(4);
    setMonthlyContribution("0");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600"><Calculator size={17} /> Free Finance Tools</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Compound Interest Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">Estimate how your savings grow with compound interest and optional monthly deposits.</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Compound Interest Investment Details</h2>
              <button type="button" onClick={reset} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-900"><RotateCcw size={15} /> Reset</button>
            </div>
            <div className="space-y-5">
              <div><label htmlFor="ci-principal" className={label}>Initial Investment (₹)</label><input id="ci-principal" type="number" min="0" step="any" className={field} value={principal} onChange={(e) => setPrincipal(e.target.value)} /></div>
              <div><label htmlFor="ci-rate" className={label}>Annual Interest Rate (%)</label><input id="ci-rate" type="number" min="0" step="any" className={field} value={annualRate} onChange={(e) => setAnnualRate(e.target.value)} /></div>
              <div><label htmlFor="ci-years" className={label}>Investment Duration (Years)</label><input id="ci-years" type="number" min="0" step="any" className={field} value={years} onChange={(e) => setYears(e.target.value)} /></div>
              <div><label htmlFor="ci-frequency" className={label}>Compounding Frequency</label><select id="ci-frequency" className={field} value={frequency} onChange={(e) => setFrequency(Number(e.target.value) as Frequency)}><option value={1}>Annually</option><option value={2}>Half-yearly</option><option value={4}>Quarterly</option><option value={12}>Monthly</option><option value={365}>Daily (365 days)</option></select></div>
              <div><label htmlFor="ci-contribution" className={label}>Additional Monthly Deposit (₹) — Optional</label><input id="ci-contribution" type="number" min="0" step="any" className={field} value={monthlyContribution} onChange={(e) => setMonthlyContribution(e.target.value)} /><p className="mt-1 text-xs text-slate-500">Deposits are assumed at the end of each month.</p></div>
            </div>
          </section>
          <section className="space-y-6 lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><TrendingUp size={18} /> Estimated Maturity Value</p>
              <p className="mt-3 break-words text-3xl font-extrabold text-slate-900 sm:text-4xl">{money(result.balance)}</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-medium text-slate-500">Total Amount Invested</p><p className="mt-1 break-words text-xl font-bold text-slate-900">{money(result.deposited)}</p></div>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-medium text-emerald-700">Estimated Interest Earned</p><p className="mt-1 break-words text-xl font-bold text-emerald-700">{money(result.interest)}</p></div>
              </div>
              <div className="mt-6 h-3 overflow-hidden rounded-full bg-emerald-100" aria-label="Principal and interest proportions">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: `${result.balance > 0 ? Math.min(100, (result.deposited / result.balance) * 100) : 0}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500"><span>Invested: {result.balance > 0 ? formatNumber((result.deposited / result.balance) * 100) : 0}%</span><span>Interest: {result.balance > 0 ? formatNumber((result.interest / result.balance) * 100) : 0}%</span></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Year-wise Compound Interest Growth</h2>
              <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-3 pr-3">Year</th><th className="py-3 pr-3 text-right">Invested</th><th className="py-3 pr-3 text-right">Interest</th><th className="py-3 text-right">Balance</th></tr></thead><tbody>{result.annualRows.map((row) => <tr key={row.year} className="border-b border-slate-100 last:border-0"><td className="py-3 pr-3">{row.year}</td><td className="py-3 pr-3 text-right">{money(row.invested)}</td><td className="py-3 pr-3 text-right">{money(row.interest)}</td><td className="py-3 text-right font-semibold">{money(row.balance)}</td></tr>)}</tbody></table>{result.annualRows.length === 0 && <p className="py-5 text-sm text-slate-500">Enter at least one year to view the annual growth table.</p>}</div>
            </div>
            <p className="text-xs leading-5 text-slate-500">Illustrative estimates only. The annual nominal rate is compounded at the selected frequency. Monthly deposits use an equivalent effective monthly rate; partial months receive interest but no additional monthly deposit. Taxes, fees, inflation and rate changes are excluded. Actual returns may differ.</p>
          </section>
        </div>
        <ToolSeoContent pageName="Compound Interest Calculator" data={financeToolContent["compound-interest-calculator"]} />
      </div>
    </main>
  );
}
