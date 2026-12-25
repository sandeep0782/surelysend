"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { financeToolContentBatch2 } from "@/lib/tool-seo-data";
import { Calculator, RotateCcw, Percent, Tag } from "lucide-react";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

export default function DiscountCalculator() {
  const [originalPrice, setOriginalPrice] = useState("1000");
  const [discountPercent, setDiscountPercent] = useState("20");
  const [extraDiscountPercent, setExtraDiscountPercent] = useState("0");
  const [quantity, setQuantity] = useState("1");
  const [mode, setMode] = useState<"percentage" | "final">("percentage");
  const [desiredFinalPrice, setDesiredFinalPrice] = useState("800");

  const result = useMemo(() => {
    const price = Math.max(0, Number(originalPrice) || 0);
    const qty = Math.max(0, Number(quantity) || 0);
    const first = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    const extra = Math.min(100, Math.max(0, Number(extraDiscountPercent) || 0));
    const target = Math.max(0, Number(desiredFinalPrice) || 0);
    const finalUnitPrice =
      mode === "percentage"
        ? price * (1 - first / 100) * (1 - extra / 100)
        : target;
    const savingsPerUnit = price - finalUnitPrice;
    const effectiveDiscount = price > 0 ? (savingsPerUnit / price) * 100 : 0;
    return {
      price,
      qty,
      finalUnitPrice,
      savingsPerUnit,
      effectiveDiscount,
      originalTotal: price * qty,
      finalTotal: finalUnitPrice * qty,
      totalSavings: savingsPerUnit * qty,
    };
  }, [originalPrice, discountPercent, extraDiscountPercent, quantity, mode, desiredFinalPrice]);

  const reset = () => {
    setOriginalPrice("1000");
    setDiscountPercent("20");
    setExtraDiscountPercent("0");
    setQuantity("1");
    setMode("percentage");
    setDesiredFinalPrice("800");
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Tag size={17} /> Free Business Tool
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Discount Calculator
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Calculate discounted prices, total savings, effective discounts, and the discount needed to reach a target price.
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
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Calculator size={20} className="text-emerald-600" /> Enter Price and Discount
            </h2>
            <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode("percentage")}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${mode === "percentage" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                Calculate Discount
              </button>
              <button
                type="button"
                onClick={() => setMode("final")}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${mode === "final" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                Find Discount %
              </button>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="original-price" className={labelClass}>Original Price (₹)</label>
                <input id="original-price" type="number" min="0" step="any" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="quantity" className={labelClass}>Quantity</label>
                <input id="quantity" type="number" min="0" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass} />
              </div>
              {mode === "percentage" ? (
                <>
                  <div>
                    <label htmlFor="discount-percent" className={labelClass}>Discount (%)</label>
                    <input id="discount-percent" type="number" min="0" max="100" step="any" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="extra-discount" className={labelClass}>Additional Discount (%)</label>
                    <input id="extra-discount" type="number" min="0" max="100" step="any" value={extraDiscountPercent} onChange={(e) => setExtraDiscountPercent(e.target.value)} className={inputClass} />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <label htmlFor="desired-final-price" className={labelClass}>Target Final Price per Unit (₹)</label>
                  <input id="desired-final-price" type="number" min="0" step="any" value={desiredFinalPrice} onChange={(e) => setDesiredFinalPrice(e.target.value)} className={inputClass} />
                </div>
              )}
            </div>
            {mode === "percentage" ? (
              <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
                Additional discounts are applied one after another, not added together. For example, 20% followed by 10% is a 28% effective discount.
              </p>
            ) : (
              <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
                Enter the original and target selling prices to find the discount percentage required. A target above the original price will show a negative discount (a price increase).
              </p>
            )}
          </section>

          <section className="space-y-5 lg:col-span-2" aria-live="polite">
            <div className="rounded-2xl bg-emerald-600 p-6 text-white shadow-sm">
              <p className="text-sm font-medium text-emerald-100">Final Price per Unit</p>
              <p className="mt-2 break-words text-3xl font-bold">{money(result.finalUnitPrice)}</p>
              <div className="mt-5 flex items-center gap-2 border-t border-emerald-500 pt-4 text-sm">
                <Percent size={17} /> Effective Discount: {result.effectiveDiscount.toFixed(2)}%
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-5 text-lg font-bold text-slate-900">Price Breakdown</h2>
              <dl className="space-y-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Original Price</dt><dd className="font-semibold text-slate-900">{money(result.price)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Savings per Unit</dt><dd className="font-semibold text-emerald-700">{money(result.savingsPerUnit)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Quantity</dt><dd className="font-semibold text-slate-900">{result.qty}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Original Total</dt><dd className="font-semibold text-slate-900">{money(result.originalTotal)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Total Savings</dt><dd className="font-semibold text-emerald-700">{money(result.totalSavings)}</dd></div>
                <div className="flex justify-between gap-3 border-t border-slate-200 pt-4"><dt className="font-bold text-slate-900">Final Total</dt><dd className="text-lg font-bold text-emerald-700">{money(result.finalTotal)}</dd></div>
              </dl>
            </div>
          </section>
        </div>
        <p className="mt-6 text-xs text-slate-500">Discounts are calculated before any applicable taxes or additional charges. Inputs are calculated locally in your browser.</p>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="Discount Calculator" data={financeToolContentBatch2["discount-calculator"]} />
      </div>
    </main>
  );
}
