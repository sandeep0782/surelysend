"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContentBatch2 } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

type Frequency = 1 | 2 | 4 | 12;
type Payout = "cumulative" | "non-cumulative";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

export default function FDCalculatorPage() {
  const [principal, setPrincipal] = useState("100000");
  const [annualRate, setAnnualRate] = useState("7");
  const [years, setYears] = useState("5");
  const [months, setMonths] = useState("0");
  const [frequency, setFrequency] = useState<Frequency>(4);
  const [payout, setPayout] = useState<Payout>("cumulative");

  const result = useMemo(() => {
    const p = Math.max(0, Number(principal) || 0);
    const r = Math.max(0, Number(annualRate) || 0) / 100;
    const duration =
      Math.max(0, Number(years) || 0) + Math.max(0, Number(months) || 0) / 12;
    const n = frequency;
    const maturity = p * Math.pow(1 + r / n, n * duration);
    const simpleInterest = p * r * duration;
    const total = payout === "cumulative" ? maturity : p + simpleInterest;
    const interest = total - p;
    const annualRows = [] as {
      year: number;
      balance: number;
      interest: number;
    }[];
    for (let year = 1; year <= Math.ceil(duration) && year <= 100; year++) {
      const elapsed = Math.min(year, duration);
      const balance =
        payout === "cumulative"
          ? p * Math.pow(1 + r / n, n * elapsed)
          : p + p * r * elapsed;
      annualRows.push({ year, balance, interest: balance - p });
    }
    return {
      p,
      duration,
      total,
      interest,
      annualRows,
      monthlyPayout: (p * r) / 12,
      quarterlyPayout: (p * r) / 4,
    };
  }, [principal, annualRate, years, months, frequency, payout]);

  const reset = () => {
    setPrincipal("100000");
    setAnnualRate("7");
    setYears("5");
    setMonths("0");
    setFrequency(4);
    setPayout("cumulative");
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={18} /> Free Finance Tool
            </p>
            <h1 className="text-3xl font-bold text-slate-900">FD Calculator</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Estimate fixed deposit maturity value and interest earnings for
              cumulative or non-cumulative deposits.
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <h2 className="mb-6 text-lg font-bold text-slate-900">
              Deposit Details
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fd-principal" className={labelClass}>
                  Deposit Amount (₹)
                </label>
                <input
                  id="fd-principal"
                  type="number"
                  min="0"
                  step="1000"
                  className={inputClass}
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="fd-rate" className={labelClass}>
                  Annual Interest Rate (%)
                </label>
                <input
                  id="fd-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  className={inputClass}
                  value={annualRate}
                  onChange={(e) => setAnnualRate(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="fd-frequency" className={labelClass}>
                  Compounding Frequency
                </label>
                <select
                  id="fd-frequency"
                  className={inputClass}
                  value={frequency}
                  onChange={(e) =>
                    setFrequency(Number(e.target.value) as Frequency)
                  }
                  disabled={payout === "non-cumulative"}
                >
                  <option value={1}>Annually</option>
                  <option value={2}>Half-yearly</option>
                  <option value={4}>Quarterly</option>
                  <option value={12}>Monthly</option>
                </select>
              </div>
              <div>
                <label htmlFor="fd-years" className={labelClass}>
                  Tenure (Years)
                </label>
                <input
                  id="fd-years"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  className={inputClass}
                  value={years}
                  onChange={(e) => setYears(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="fd-months" className={labelClass}>
                  Additional Months
                </label>
                <input
                  id="fd-months"
                  type="number"
                  min="0"
                  max="11"
                  step="1"
                  className={inputClass}
                  value={months}
                  onChange={(e) => setMonths(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fd-type" className={labelClass}>
                  FD Type
                </label>
                <select
                  id="fd-type"
                  className={inputClass}
                  value={payout}
                  onChange={(e) => setPayout(e.target.value as Payout)}
                >
                  <option value="cumulative">
                    Cumulative (Interest Reinvested)
                  </option>
                  <option value="non-cumulative">
                    Non-cumulative (Interest Paid Out)
                  </option>
                </select>
              </div>
            </div>
            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
              Cumulative FD assumes a constant annual rate and periodic
              compounding. Non-cumulative FD assumes simple interest paid out
              without reinvestment. Actual bank calculations, payout intervals,
              taxes, TDS and premature withdrawal rules may differ.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="mb-5 flex items-center gap-2 text-lg font-bold text-slate-900">
              <TrendingUp size={20} className="text-emerald-600" /> FD Results
            </div>
            <div className="rounded-2xl bg-emerald-50 p-5">
              <p className="text-sm font-medium text-emerald-800">
                {payout === "cumulative"
                  ? "Estimated Maturity Value"
                  : "Principal + Total Interest"}
              </p>
              <p className="mt-2 break-words text-3xl font-bold text-emerald-700">
                {money(result.total)}
              </p>
            </div>
            <div className="mt-5 space-y-4 text-sm">
              <div className="flex justify-between gap-3 border-b border-slate-100 pb-3">
                <span className="text-slate-500">Deposit Amount</span>
                <strong>{money(result.p)}</strong>
              </div>
              <div className="flex justify-between gap-3 border-b border-slate-100 pb-3">
                <span className="text-slate-500">Total Interest Earned</span>
                <strong>{money(result.interest)}</strong>
              </div>
              <div className="flex justify-between gap-3 border-b border-slate-100 pb-3">
                <span className="text-slate-500">Tenure</span>
                <strong>{result.duration.toFixed(2)} years</strong>
              </div>
              {payout === "non-cumulative" && (
                <>
                  <div className="flex justify-between gap-3 border-b border-slate-100 pb-3">
                    <span className="text-slate-500">
                      Estimated Monthly Interest
                    </span>
                    <strong>{money(result.monthlyPayout)}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">
                      Estimated Quarterly Interest
                    </span>
                    <strong>{money(result.quarterlyPayout)}</strong>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Year-wise FD Growth
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {payout === "cumulative"
                ? "Projected accumulated balance"
                : "Principal plus cumulative interest paid out"}{" "}
              at each year-end.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-6 py-3">Year</th>
                  <th className="px-6 py-3 text-right">Total Interest</th>
                  <th className="px-6 py-3 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody>
                {result.annualRows.map((row) => (
                  <tr key={row.year} className="border-t border-slate-100">
                    <td className="px-6 py-3">{row.year}</td>
                    <td className="px-6 py-3 text-right">
                      {money(row.interest)}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold">
                      {money(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {result.annualRows.length === 0 && (
              <p className="p-6 text-sm text-slate-500">
                Enter a tenure greater than zero to see the year-wise breakdown.
              </p>
            )}
          </div>
        </section>
        <p className="mt-5 text-xs leading-5 text-slate-500">
          Illustrative calculator only. Bank-specific FD terms, day-count
          conventions, TDS, taxes and interest rounding can affect actual
          returns.
        </p>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="FD Calculator" data={financeToolContentBatch2["fd-calculator"]} />
      </div>
    </main>
  );
}
