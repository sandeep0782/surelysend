"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContent } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

const formatINR = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value);

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function BreakEvenCalculator() {
  const [fixedCosts, setFixedCosts] = useState("50000");
  const [sellingPrice, setSellingPrice] = useState("999");
  const [variableCost, setVariableCost] = useState("500");
  const [expectedUnits, setExpectedUnits] = useState("150");
  const [targetProfit, setTargetProfit] = useState("25000");

  const result = useMemo(() => {
    const fixed = Math.max(0, Number(fixedCosts) || 0);
    const price = Math.max(0, Number(sellingPrice) || 0);
    const variable = Math.max(0, Number(variableCost) || 0);
    const units = Math.max(0, Number(expectedUnits) || 0);
    const target = Math.max(0, Number(targetProfit) || 0);
    const contribution = price - variable;
    const valid = contribution > 0;
    const breakEvenUnits = valid ? Math.ceil(fixed / contribution) : null;
    const breakEvenRevenue =
      breakEvenUnits === null ? null : breakEvenUnits * price;
    const requiredUnits = valid
      ? Math.ceil((fixed + target) / contribution)
      : null;
    const revenue = units * price;
    const totalCosts = fixed + units * variable;
    const profit = revenue - totalCosts;
    const marginOfSafety =
      revenue > 0 && breakEvenRevenue !== null
        ? ((revenue - breakEvenRevenue) / revenue) * 100
        : null;
    return {
      fixed,
      price,
      variable,
      units,
      target,
      contribution,
      valid,
      breakEvenUnits,
      breakEvenRevenue,
      requiredUnits,
      revenue,
      totalCosts,
      profit,
      marginOfSafety,
      contributionMargin: price > 0 ? (contribution / price) * 100 : 0,
    };
  }, [fixedCosts, sellingPrice, variableCost, expectedUnits, targetProfit]);

  const reset = () => {
    setFixedCosts("50000");
    setSellingPrice("999");
    setVariableCost("500");
    setExpectedUnits("150");
    setTargetProfit("25000");
  };

  const inputs = [
    {
      label: "Total Fixed Costs (₹)",
      value: fixedCosts,
      set: setFixedCosts,
      help: "Rent, salaries and other costs that do not vary with units sold.",
    },
    {
      label: "Selling Price per Unit (₹)",
      value: sellingPrice,
      set: setSellingPrice,
      help: "Revenue earned for each unit sold.",
    },
    {
      label: "Variable Cost per Unit (₹)",
      value: variableCost,
      set: setVariableCost,
      help: "Material, packaging and other per-unit costs.",
    },
    {
      label: "Expected Sales Quantity",
      value: expectedUnits,
      set: setExpectedUnits,
      help: "Units you expect to sell in the same period.",
    },
    {
      label: "Target Profit (₹)",
      value: targetProfit,
      set: setTargetProfit,
      help: "Profit goal for the same period, before income tax.",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={18} /> Free Business Tools
            </p>
            <h1 className="text-3xl font-bold text-slate-900">
              Break-even Calculator
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Find how many units you must sell to cover your costs, and
              estimate profit at your expected sales volume.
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
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="mb-5 text-lg font-bold text-slate-900">
              Business Inputs
            </h2>
            <div className="space-y-5">
              {inputs.map((input) => (
                <div key={input.label}>
                  <label className="block text-sm font-semibold text-slate-700">
                    {input.label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    className={fieldClass}
                    value={input.value}
                    onChange={(e) => input.set(e.target.value)}
                  />
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">
                    {input.help}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="space-y-6 lg:col-span-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-2">
                <TrendingUp size={20} className="text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  Break-even Results
                </h2>
              </div>
              {!result.valid && (
                <p
                  role="alert"
                  className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
                >
                  Selling price must be greater than variable cost per unit to
                  calculate a break-even point.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-emerald-50 p-5">
                  <p className="text-sm font-medium text-emerald-800">
                    Break-even Quantity
                  </p>
                  <p className="mt-2 text-3xl font-bold text-emerald-800">
                    {result.breakEvenUnits === null
                      ? "Not achievable"
                      : `${formatNumber(result.breakEvenUnits)} units`}
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">
                    Minimum whole units to cover fixed and variable costs
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100 p-5">
                  <p className="text-sm font-medium text-slate-600">
                    Break-even Sales Revenue
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {result.breakEvenRevenue === null
                      ? "Not achievable"
                      : formatINR(result.breakEvenRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Revenue at rounded-up break-even quantity
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-sm text-slate-500">
                    Contribution per Unit
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {formatINR(result.contribution)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-sm text-slate-500">Contribution Margin</p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {formatNumber(result.contributionMargin)}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-sm text-slate-500">
                    Expected Profit / Loss
                  </p>
                  <p
                    className={`mt-2 text-2xl font-bold ${result.profit >= 0 ? "text-emerald-700" : "text-red-600"}`}
                  >
                    {formatINR(result.profit)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    At {formatNumber(result.units)} expected units
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-sm text-slate-500">
                    Units for Target Profit
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {result.requiredUnits === null
                      ? "Not achievable"
                      : `${formatNumber(result.requiredUnits)} units`}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Expected Sales Summary
              </h2>
              <div className="space-y-3 text-sm">
                {[
                  ["Expected Revenue", formatINR(result.revenue)],
                  ["Fixed Costs", formatINR(result.fixed)],
                  ["Variable Costs", formatINR(result.units * result.variable)],
                  ["Total Costs", formatINR(result.totalCosts)],
                  ["Expected Profit / Loss", formatINR(result.profit)],
                  [
                    "Margin of Safety",
                    result.marginOfSafety === null
                      ? "N/A"
                      : `${formatNumber(result.marginOfSafety)}%`,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                  >
                    <span className="text-slate-600">{label}</span>
                    <strong className="text-right text-slate-900">
                      {value}
                    </strong>
                  </div>
                ))}
              </div>
            </section>
            <p className="text-xs leading-5 text-slate-500">
              Calculations assume constant selling price and variable cost per
              unit, with all units sold in the same period. They exclude income
              tax and financing costs unless included in your inputs. Break-even
              quantity is rounded up to whole units.
            </p>
          </div>
        </div>
        <ToolSeoContent pageName="Break-even Calculator" data={financeToolContent["break-even-calculator"]} />
      </div>
    </main>
  );
}
