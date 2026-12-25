"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContentBatch2 } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
const num = (value: string) => Math.max(0, Number(value) || 0);
const percent = (value: number | null) =>
  value === null ? "—" : `${value.toFixed(2)}%`;

export default function ProfitMarginCalculator() {
  const [cost, setCost] = useState("500");
  const [selling, setSelling] = useState("999");
  const [extra, setExtra] = useState("0");
  const [quantity, setQuantity] = useState("1");
  const [target, setTarget] = useState("30");

  const result = useMemo(() => {
    const cp = num(cost);
    const sp = num(selling);
    const additional = num(extra);
    const qty = num(quantity);
    const totalCost = cp + additional;
    const grossProfit = sp - cp;
    const netProfit = sp - totalCost;
    const margin = sp > 0 ? (netProfit / sp) * 100 : null;
    const markup = totalCost > 0 ? (netProfit / totalCost) * 100 : null;
    const targetMargin = Math.min(99.99, num(target));
    const targetSelling = totalCost / (1 - targetMargin / 100);
    return {
      cp,
      sp,
      additional,
      qty,
      totalCost,
      grossProfit,
      netProfit,
      margin,
      markup,
      targetSelling,
    };
  }, [cost, selling, extra, quantity, target]);

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";
  const fields = [
    { label: "Cost Price (₹)", value: cost, setter: setCost },
    { label: "Selling Price (₹)", value: selling, setter: setSelling },
    { label: "Additional Cost per Unit (₹)", value: extra, setter: setExtra },
    { label: "Quantity", value: quantity, setter: setQuantity },
    { label: "Target Profit Margin (%)", value: target, setter: setTarget },
  ];
  const rows = [
    ["Gross Profit / Unit", money(result.grossProfit)],
    ["Total Cost / Unit", money(result.totalCost)],
    ["Net Profit / Unit", money(result.netProfit)],
    ["Net Profit Margin", percent(result.margin)],
    ["Markup on Total Cost", percent(result.markup)],
    ["Total Revenue", money(result.sp * result.qty)],
    ["Total Net Profit", money(result.netProfit * result.qty)],
    ["Break-even Selling Price / Unit", money(result.totalCost)],
    ["Selling Price for Target Margin", money(result.targetSelling)],
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={18} /> Free Business Tool
            </p>
            <h1 className="text-3xl font-bold text-slate-900">
              Profit Margin Calculator
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Calculate profit, margin, markup, break-even price and target
              selling price.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCost("500");
              setSelling("999");
              setExtra("0");
              setQuantity("1");
              setTarget("30");
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="mb-5 text-lg font-bold text-slate-900">
              Enter Cost and Selling Price
            </h2>
            <div className="space-y-4">
              {fields.map(({ label, value, setter }) => (
                <div key={label}>
                  <label className={labelClass}>{label}</label>
                  <input
                    type="number"
                    min="0"
                    max={label.includes("Target") ? "99.99" : undefined}
                    step="any"
                    inputMode="decimal"
                    className={inputClass}
                    value={value}
                    onChange={(event) => setter(event.target.value)}
                  />
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-slate-900">
              <TrendingUp size={20} className="text-emerald-600" /> Profit
              Analysis
            </h2>
            <div className="mb-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-emerald-50 p-5">
                <p className="text-sm font-medium text-emerald-800">
                  Net Profit / Unit
                </p>
                <p
                  className={`mt-2 text-2xl font-bold ${result.netProfit < 0 ? "text-red-600" : "text-emerald-700"}`}
                >
                  {money(result.netProfit)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 p-5">
                <p className="text-sm font-medium text-slate-700">
                  Profit Margin
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {percent(result.margin)}
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <span className="text-slate-600">{label}</span>
                  <strong className="text-right text-slate-900">{value}</strong>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">
              Gross profit = selling price − cost price. Net profit = selling
              price − cost price − additional cost. Margin is based on selling
              price; markup is based on total cost. Calculations exclude tax
              unless you include it in the entered amounts.
            </p>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="Profit Margin Calculator" data={financeToolContentBatch2["profit-margin-calculator"]} />
      </div>
    </main>
  );
}
