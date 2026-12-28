"use client";

import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Calculator, RotateCcw, TrendingUp } from "lucide-react";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

const number = (value: string) => Math.max(0, Number(value) || 0);
const pct = (value: number) => `${value.toFixed(2)}%`;

export default function ProfitMarginCalculator() {
  const [purchase, setPurchase] = useState("500");
  const [selling, setSelling] = useState("999");
  const [commission, setCommission] = useState("35");
  const [shipping, setShipping] = useState("0");
  const [other, setOther] = useState("0");
  const [returnRate, setReturnRate] = useState("30");
  const [returnCost, setReturnCost] = useState("0");
  const [quantity, setQuantity] = useState("100");

  const result = useMemo(() => {
    const cost = number(purchase);
    const price = number(selling);
    const feeRate = Math.min(100, number(commission)) / 100;
    const returns = Math.min(100, number(returnRate)) / 100;
    const dispatches = number(quantity);
    const fee = price * feeRate;
    const grossProfit = price - cost;
    const netProfit = grossProfit - fee - number(shipping) - number(other);
    const margin = price > 0 ? (netProfit / price) * 100 : 0;
    const markup = cost > 0 ? (netProfit / cost) * 100 : 0;
    const breakEven =
      feeRate < 1
        ? (cost + number(shipping) + number(other)) / (1 - feeRate)
        : null;
    // Assumes a returned item is recoverable/resellable, and the specified return cost
    // includes all non-recoverable return charges. No revenue or commission retained on returns.
    const expectedPerDispatch =
      (1 - returns) * netProfit - returns * number(returnCost);
    const expectedTotal = expectedPerDispatch * dispatches;
    return {
      fee,
      grossProfit,
      netProfit,
      margin,
      markup,
      breakEven,
      expectedPerDispatch,
      expectedTotal,
      successful: dispatches * (1 - returns),
      returns: dispatches * returns,
    };
  }, [
    purchase,
    selling,
    commission,
    shipping,
    other,
    returnRate,
    returnCost,
    quantity,
  ]);

  const fields = [
    {
      label: "Purchase cost per item (₹)",
      value: purchase,
      set: setPurchase,
      hint: "Cost of goods",
    },
    {
      label: "Selling price per item (₹)",
      value: selling,
      set: setSelling,
      hint: "Customer selling price",
    },
    {
      label: "Marketplace commission (%)",
      value: commission,
      set: setCommission,
      hint: "Percentage of selling price",
    },
    {
      label: "Shipping cost per successful sale (₹)",
      value: shipping,
      set: setShipping,
      hint: "Seller-paid shipping",
    },
    {
      label: "Other cost per successful sale (₹)",
      value: other,
      set: setOther,
      hint: "Packaging, ads, etc.",
    },
    {
      label: "Expected return rate (%)",
      value: returnRate,
      set: setReturnRate,
      hint: "0 to 100%",
    },
    {
      label: "Non-recoverable cost per return (₹)",
      value: returnCost,
      set: setReturnCost,
      hint: "Reverse shipping, damage, etc.",
    },
    {
      label: "Dispatched quantity",
      value: quantity,
      set: setQuantity,
      hint: "Number of orders dispatched",
    },
  ];

  const reset = () => {
    setPurchase("500");
    setSelling("999");
    setCommission("35");
    setShipping("0");
    setOther("0");
    setReturnRate("30");
    setReturnCost("0");
    setQuantity("100");
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <Calculator size={17} /> Free Business Tools
            </p>
            <h1 className="text-3xl font-bold text-slate-900">
              E-commerce Marketplace Profit Calculator
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Calculate marketplace selling profit, margin, markup and the
              effect of returns. All calculations update instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-3">
            <h2 className="mb-5 text-lg font-bold text-slate-900">
              Enter your costs and sales
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field.label} className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    {field.label}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={field.label.includes("(%)") ? 100 : undefined}
                    step="any"
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    {field.hint}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-4 lg:col-span-2" aria-live="polite">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                <TrendingUp size={17} className="text-emerald-600" /> Net profit
                per successful sale
              </p>
              <p
                className={`mt-2 text-3xl font-bold ${result.netProfit >= 0 ? "text-emerald-700" : "text-red-600"}`}
              >
                {money(result.netProfit)}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Net margin</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {pct(result.margin)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">
                    Net markup on purchase
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {pct(result.markup)}
                  </p>
                </div>
              </div>
              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Gross profit (before fees)</dt>
                  <dd className="font-semibold">{money(result.grossProfit)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Marketplace commission</dt>
                  <dd className="font-semibold">{money(result.fee)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Break-even selling price</dt>
                  <dd className="font-semibold">
                    {result.breakEven === null
                      ? "Not possible at 100% fee"
                      : money(result.breakEven)}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                Return-adjusted estimate
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Based on dispatched quantity and estimated returns
              </p>
              <p
                className={`mt-4 text-2xl font-bold ${result.expectedTotal >= 0 ? "text-emerald-700" : "text-red-600"}`}
              >
                {money(result.expectedTotal)}
              </p>
              <p className="text-xs text-slate-500">Expected total profit</p>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Expected successful sales</dt>
                  <dd className="font-semibold">
                    {result.successful.toFixed(1)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Expected returns</dt>
                  <dd className="font-semibold">{result.returns.toFixed(1)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">
                    Expected profit per dispatch
                  </dt>
                  <dd className="font-semibold">
                    {money(result.expectedPerDispatch)}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
        <p className="mt-6 text-xs leading-5 text-slate-500">
          Assumptions: commission is charged only on successful sales; returned
          inventory is recoverable and can be resold; all non-recoverable costs
          of a return are entered in “Non-recoverable cost per return.” GST on
          fees, TCS/TDS, discounts, inventory write-offs, and tax accounting are
          not modeled separately. Enter prices and costs on a consistent tax
          basis. Estimates are not a substitute for a detailed marketplace
          settlement statement.
        </p>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="marketplace-profit-calculator" />
      </div>
    </main>
  );
}
