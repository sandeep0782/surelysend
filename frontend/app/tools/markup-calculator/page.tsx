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
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const percent = (value: number) =>
  `${Number.isFinite(value) ? value.toFixed(2) : "0.00"}%`;

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

function NumberField({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
      </span>
      <div className="relative">
        <input
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldClass} ${suffix ? "pr-12" : ""}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-slate-400">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

function Result({
  label,
  value,
  emphasized = false,
}: {
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${emphasized ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-2 break-words text-xl font-bold ${emphasized ? "text-emerald-700" : "text-slate-900"}`}
      >
        {value}
      </p>
    </div>
  );
}

export default function MarkupCalculatorPage() {
  const [costPrice, setCostPrice] = useState("500");
  const [additionalCost, setAdditionalCost] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("750");
  const [quantity, setQuantity] = useState("1");
  const [targetMarkup, setTargetMarkup] = useState("50");

  const values = useMemo(() => {
    const safe = (input: string) => Math.max(0, Number(input) || 0);
    const unitCost = safe(costPrice) + safe(additionalCost);
    const price = safe(sellingPrice);
    const units = safe(quantity);
    const markupTarget = safe(targetMarkup);
    const unitProfit = price - unitCost;
    return {
      unitCost,
      unitProfit,
      markup: unitCost > 0 ? (unitProfit / unitCost) * 100 : null,
      margin: price > 0 ? (unitProfit / price) * 100 : null,
      totalCost: unitCost * units,
      totalRevenue: price * units,
      totalProfit: unitProfit * units,
      targetPrice: unitCost * (1 + markupTarget / 100),
      breakEven: unitCost,
    };
  }, [costPrice, additionalCost, sellingPrice, quantity, targetMarkup]);

  function reset() {
    setCostPrice("500");
    setAdditionalCost("0");
    setSellingPrice("750");
    setQuantity("1");
    setTargetMarkup("50");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={18} /> Free Business Tools
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Markup Calculator
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Calculate markup on cost, profit margin, and the selling price
              needed to achieve a target markup.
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
            <h2 className="mb-5 text-lg font-bold text-slate-900">
              Enter your values
            </h2>
            <div className="space-y-5">
              <NumberField
                label="Cost Price per Unit (₹)"
                value={costPrice}
                onChange={setCostPrice}
              />
              <NumberField
                label="Additional Cost per Unit (₹)"
                value={additionalCost}
                onChange={setAdditionalCost}
              />
              <NumberField
                label="Selling Price per Unit (₹)"
                value={sellingPrice}
                onChange={setSellingPrice}
              />
              <NumberField
                label="Quantity"
                value={quantity}
                onChange={setQuantity}
              />
              <div className="border-t border-slate-100 pt-5">
                <NumberField
                  label="Target Markup"
                  value={targetMarkup}
                  onChange={setTargetMarkup}
                  suffix="%"
                />
              </div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">
              Additional cost is treated as part of the unit cost. All amounts
              are before taxes unless you enter tax-inclusive figures.
            </p>
          </section>

          <section className="space-y-5 lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-2">
                <TrendingUp className="text-emerald-600" size={20} />
                <h2 className="text-lg font-bold text-slate-900">
                  Markup & Profit Results
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Result
                  label="Markup on Cost"
                  value={
                    values.markup === null ? "N/A" : percent(values.markup)
                  }
                  emphasized
                />
                <Result
                  label="Profit Margin on Sales"
                  value={
                    values.margin === null ? "N/A" : percent(values.margin)
                  }
                />
                <Result
                  label="Total Cost per Unit"
                  value={money(values.unitCost)}
                />
                <Result
                  label="Profit per Unit"
                  value={money(values.unitProfit)}
                />
                <Result
                  label="Break-even Selling Price"
                  value={money(values.breakEven)}
                />
                <Result
                  label="Selling Price at Target Markup"
                  value={money(values.targetPrice)}
                  emphasized
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Totals for {quantity || "0"} units
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Result label="Total Cost" value={money(values.totalCost)} />
                <Result
                  label="Total Revenue"
                  value={money(values.totalRevenue)}
                />
                <Result
                  label="Total Profit"
                  value={money(values.totalProfit)}
                  emphasized
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                How markup is calculated
              </h2>
              <div className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                <p>
                  <strong className="text-slate-800">Markup %</strong> =
                  (Selling Price − Total Unit Cost) ÷ Total Unit Cost × 100
                </p>
                <p>
                  <strong className="text-slate-800">Margin %</strong> =
                  (Selling Price − Total Unit Cost) ÷ Selling Price × 100
                </p>
                <p>
                  <strong className="text-slate-800">
                    Target Selling Price
                  </strong>{" "}
                  = Total Unit Cost × (1 + Target Markup ÷ 100)
                </p>
                <p className="text-xs text-slate-500">
                  When cost is zero, markup is undefined. When selling price is
                  zero, margin is undefined.
                </p>
              </div>
            </div>
          </section>
        </div>
        <ToolSeoContent pageName="Markup Calculator" data={financeToolContent["markup-calculator"]} />
      </div>
    </main>
  );
}
