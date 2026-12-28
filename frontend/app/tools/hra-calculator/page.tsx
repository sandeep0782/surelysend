"use client";

import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Calculator, RotateCcw, Info } from "lucide-react";

type Regime = "old" | "new";
type City = "metro" | "nonmetro";
type RulePeriod = "pre2026" | "2026";
type FormValues = {
  basic: string;
  da: string;
  hra: string;
  rent: string;
  months: string;
  city: City;
  rulePeriod: RulePeriod;
  regime: Regime;
};

const defaults: FormValues = {
  basic: "50000",
  da: "0",
  hra: "20000",
  rent: "18000",
  months: "12",
  city: "metro",
  rulePeriod: "2026",
  regime: "old",
};

const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function HRACalculator() {
  const [form, setForm] = useState<FormValues>(defaults);
  const change = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const result = useMemo(() => {
    const value = (key: "basic" | "da" | "hra" | "rent") =>
      Math.max(0, Number(form[key]) || 0);
    const months = Math.min(12, Math.max(1, Math.floor(Number(form.months) || 1)));
    const salary = (value("basic") + value("da")) * months;
    const received = value("hra") * months;
    const rent = value("rent") * months;
    const rentMinusTenPercent = Math.max(0, rent - salary * 0.1);
    const cityLimit = salary * (form.city === "metro" ? 0.5 : 0.4);
    const eligible = Math.max(0, Math.min(received, rentMinusTenPercent, cityLimit));
    const exemption = form.regime === "old" ? eligible : 0;
    return {
      months,
      salary,
      received,
      rent,
      rentMinusTenPercent,
      cityLimit,
      eligible,
      exemption,
      taxable: Math.max(0, received - exemption),
    };
  }, [form]);

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <Calculator size={18} /> Finance Tools
          </p>
          <h1 className="text-3xl font-bold text-slate-900">HRA Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">
            Estimate your House Rent Allowance (HRA) exemption under Indian income-tax rules.
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Salary and Rent Details</h2>
              <button
                type="button"
                onClick={() => setForm(defaults)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw size={16} /> Reset
              </button>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {([
                ["basic", "Monthly Basic Salary (₹)"],
                ["da", "Monthly DA Forming Part of Retirement Benefits (₹)"],
                ["hra", "Monthly HRA Received (₹)"],
                ["rent", "Monthly Rent Paid (₹)"],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <label htmlFor={key} className="mb-1.5 block text-sm font-medium text-slate-700">
                    {label}
                  </label>
                  <input
                    id={key}
                    type="number"
                    min="0"
                    step="any"
                    className={fieldClass}
                    value={form[key]}
                    onChange={(event) => change(key, event.target.value)}
                  />
                </div>
              ))}

              <div>
                <label htmlFor="months" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Months at This Salary and Rent (1–12)
                </label>
                <input
                  id="months"
                  type="number"
                  min="1"
                  max="12"
                  step="1"
                  className={fieldClass}
                  value={form.months}
                  onChange={(event) => change("months", event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="rule-period" className="mb-1.5 block text-sm font-medium text-slate-700">Applicable rule period</label>
                <select id="rule-period" className={fieldClass} value={form.rulePeriod} onChange={(event) => setForm(prev => ({ ...prev, rulePeriod: event.target.value as RulePeriod, city: "nonmetro" }))}>
                  <option value="2026">From 1 April 2026 — Rule 279</option>
                  <option value="pre2026">Through 31 March 2026 — earlier Rule 2A</option>
                </select>
                <p className="mt-1 text-xs text-slate-500">Verify the rule for the relevant period and the location condition.</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="city" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Applicable accommodation city group
                </label>
                <select
                  id="city"
                  className={fieldClass}
                  value={form.city}
                  onChange={(event) => change("city", event.target.value as City)}
                >
                  <option value="metro">{form.rulePeriod === "2026" ? "Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad, Bengaluru (50%)" : "Delhi, Mumbai, Kolkata, Chennai (50%)"}</option>
                  <option value="nonmetro">Other Cities (40%)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="regime" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Income Tax Regime
                </label>
                <select
                  id="regime"
                  className={fieldClass}
                  value={form.regime}
                  onChange={(event) => change("regime", event.target.value as Regime)}
                >
                  <option value="old">Old Tax Regime — HRA Exemption Available</option>
                  <option value="new">New Tax Regime — HRA Exemption Not Available</option>
                </select>
              </div>
            </div>
          </section>

          <section className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <p className="text-sm font-semibold text-emerald-700">Estimated HRA Exemption</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{rupees(result.exemption)}</p>
              <p className="mt-2 text-xs text-slate-500">
                For {result.months} month{result.months === 1 ? "" : "s"} under the selected regime
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
                <div>
                  <p className="text-xs text-slate-500">Total HRA Received</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{rupees(result.received)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Taxable HRA</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{rupees(result.taxable)}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-900">HRA Exemption Breakdown</h2>
              <p className="mb-4 text-xs text-slate-500">
                Under the old regime, the exemption is the lowest of the following three values.
              </p>
              <div className="space-y-3">
                {([
                  ["Actual HRA Received", result.received],
                  ["Rent Paid − 10% of Salary", result.rentMinusTenPercent],
                  [form.city === "metro" ? "50% of eligible salary" : "40% of eligible salary", result.cityLimit],
                ] as const).map(([label, amount]) => (
                  <div key={label} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 text-sm">
                    <span className="text-slate-600">{label}</span>
                    <strong className="shrink-0 text-slate-900">{rupees(amount)}</strong>
                  </div>
                ))}
                <div className="flex items-start justify-between gap-3 pt-1 text-sm">
                  <span className="font-semibold text-slate-900">Eligible Exemption (Old Regime)</span>
                  <strong className="shrink-0 text-emerald-700">{rupees(result.eligible)}</strong>
                </div>
              </div>
            </div>

            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              <Info size={19} className="mt-0.5 shrink-0" />
              <p>
                This is an estimate, not a tax filing determination. “Salary” here includes basic pay
                and qualifying dearness allowance only; commission based on a fixed percentage of
                turnover, where applicable, is not included in this simplified calculator.
                The calculation assumes the entered amounts remain constant for the selected months.
                If your salary, city, or rent changes during the year, calculate each period separately.
                Rent receipts, landlord details, and other documentation may be required.
              </p>
            </div>
          </section>
        </div>
        <LiveToolGuide slug="hra-calculator" />
      </div>
    </main>
  );
}
