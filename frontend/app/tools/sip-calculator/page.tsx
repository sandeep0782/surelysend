"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContent } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

const number = (value: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(value);

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

type GrowthRow = {
  year: number;
  invested: number;
  value: number;
  gains: number;
  monthlySip: number;
};

export default function SIPCalculator() {
  const [monthlyInvestment, setMonthlyInvestment] = useState("5000");
  const [annualReturn, setAnnualReturn] = useState("12");
  const [years, setYears] = useState("10");
  const [stepUp, setStepUp] = useState("0");

  const result = useMemo(() => {
    const monthly = Math.max(0, Number(monthlyInvestment) || 0);
    const rate = Math.max(-99, Math.min(100, Number(annualReturn) || 0));
    const duration = Math.max(1, Math.min(50, Math.floor(Number(years) || 1)));
    const annualStep = Math.max(0, Math.min(100, Number(stepUp) || 0));
    // Convert the assumed effective annual return to an equivalent monthly rate.
    const monthlyRate = Math.pow(1 + rate / 100, 1 / 12) - 1;
    let invested = 0;
    let value = 0;
    let currentSip = monthly;
    const rows: GrowthRow[] = [];

    for (let year = 1; year <= duration; year++) {
      if (year > 1) currentSip *= 1 + annualStep / 100;
      for (let month = 1; month <= 12; month++) {
        // Assume SIP is invested at the end of each month.
        value = value * (1 + monthlyRate) + currentSip;
        invested += currentSip;
      }
      rows.push({
        year,
        invested,
        value,
        gains: value - invested,
        monthlySip: currentSip,
      });
    }
    return { invested, value, gains: value - invested, rows };
  }, [monthlyInvestment, annualReturn, years, stepUp]);

  const investedPercent =
    result.value > 0 ? Math.max(0, Math.min(100, (result.invested / result.value) * 100)) : 0;

  function reset() {
    setMonthlyInvestment("5000");
    setAnnualReturn("12");
    setYears("10");
    setStepUp("0");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={17} /> Finance Tools
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">SIP Calculator</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              Estimate how a monthly Systematic Investment Plan could grow over time.
              Include an optional annual step-up to model increasing contributions.
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="mb-6 text-lg font-bold text-slate-900">SIP Investment Details</h2>
            <div className="space-y-5">
              <div>
                <label htmlFor="sip-amount" className={labelClass}>Monthly Investment (₹)</label>
                <input id="sip-amount" type="number" min="0" step="100" className={inputClass}
                  value={monthlyInvestment} onChange={(e) => setMonthlyInvestment(e.target.value)} />
              </div>
              <div>
                <label htmlFor="sip-return" className={labelClass}>Expected Annual Return (%)</label>
                <input id="sip-return" type="number" min="-99" max="100" step="0.1" className={inputClass}
                  value={annualReturn} onChange={(e) => setAnnualReturn(e.target.value)} />
                <p className="mt-1.5 text-xs text-slate-400">An assumption, not a guaranteed return.</p>
              </div>
              <div>
                <label htmlFor="sip-years" className={labelClass}>Investment Duration (Years)</label>
                <input id="sip-years" type="number" min="1" max="50" step="1" className={inputClass}
                  value={years} onChange={(e) => setYears(e.target.value)} />
              </div>
              <div>
                <label htmlFor="sip-stepup" className={labelClass}>Annual SIP Step-up (%)</label>
                <input id="sip-stepup" type="number" min="0" max="100" step="0.5" className={inputClass}
                  value={stepUp} onChange={(e) => setStepUp(e.target.value)} />
                <p className="mt-1.5 text-xs text-slate-400">
                  Example: 10% increases the monthly contribution by 10% each year.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-5 lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-2 text-emerald-600">
                <TrendingUp size={20} />
                <h2 className="text-lg font-bold text-slate-900">Estimated SIP Results</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-emerald-50 p-5 sm:col-span-2">
                  <p className="text-sm font-medium text-emerald-800">Estimated Maturity Value</p>
                  <p className="mt-2 break-words text-3xl font-bold text-emerald-700">{money(result.value)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm text-slate-500">Total Amount Invested</p>
                  <p className="mt-2 break-words text-xl font-bold text-slate-900">{money(result.invested)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm text-slate-500">Estimated Gains / Losses</p>
                  <p className={`mt-2 break-words text-xl font-bold ${result.gains >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                    {money(result.gains)}
                  </p>
                </div>
              </div>
              <div className="mt-6">
                <div className="mb-2 flex justify-between text-xs font-medium text-slate-500">
                  <span>Invested: {money(result.invested)}</span>
                  <span>Gains: {money(result.gains)}</span>
                </div>
                {result.gains >= 0 ? (
                  <div className="flex h-4 overflow-hidden rounded-full bg-emerald-100">
                    <div className="bg-slate-500" style={{ width: `${investedPercent}%` }} />
                    <div className="flex-1 bg-emerald-500" />
                  </div>
                ) : (
                  <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    Under this negative-return assumption, the projected value is below the amount invested.
                  </div>
                )}
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Projection assumes contributions at each month-end, a constant effective annual
                  return converted to monthly compounding, and step-ups at the start of each new year.
                  Taxes, fund expenses, inflation, and exit charges are not included.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 p-5">
                <h2 className="text-lg font-bold text-slate-900">Year-wise Investment Growth</h2>
                <p className="mt-1 text-xs text-slate-500">Estimated values at the end of each year</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Year</th>
                      <th className="px-4 py-3 text-right">Monthly SIP</th>
                      <th className="px-4 py-3 text-right">Total Invested</th>
                      <th className="px-4 py-3 text-right">Estimated Gains</th>
                      <th className="px-4 py-3 text-right">Estimated Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row) => (
                      <tr key={row.year} className="border-t border-slate-100 text-slate-700">
                        <td className="px-4 py-3 font-semibold">{number(row.year)}</td>
                        <td className="px-4 py-3 text-right">{money(row.monthlySip)}</td>
                        <td className="px-4 py-3 text-right">{money(row.invested)}</td>
                        <td className="px-4 py-3 text-right">{money(row.gains)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">{money(row.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
        <ToolSeoContent pageName="SIP Calculator" data={financeToolContent["sip-calculator"]} />
      </div>
    </main>
  );
}
