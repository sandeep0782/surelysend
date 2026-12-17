"use client";

import { useMemo, useState } from "react";
import { Calculator, Copy, Check, RotateCcw, IndianRupee } from "lucide-react";

type GSTMode = "exclusive" | "inclusive";
type TaxType = "intra" | "inter";

const GST_RATES = [0, 5, 18, 40];

function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export default function GSTCalculator() {
  const [amount, setAmount] = useState("1000");
  const [rate, setRate] = useState("18");
  const [mode, setMode] = useState<GSTMode>("exclusive");
  const [taxType, setTaxType] = useState<TaxType>("intra");
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    const value = Number(amount);
    const gstRate = Number(rate);

    if (
      amount.trim() === "" ||
      rate.trim() === "" ||
      !Number.isFinite(value) ||
      !Number.isFinite(gstRate) ||
      value < 0 ||
      gstRate < 0 ||
      gstRate > 100
    ) {
      return null;
    }

    const taxableValue =
      mode === "inclusive" ? value / (1 + gstRate / 100) : value;

    const totalAmount =
      mode === "inclusive" ? value : value * (1 + gstRate / 100);

    const gstAmount = totalAmount - taxableValue;

    return {
      taxableValue,
      gstAmount,
      totalAmount,
      cgst: gstAmount / 2,
      sgst: gstAmount / 2,
      igst: gstAmount,
    };
  }, [amount, rate, mode]);

  const reset = () => {
    setAmount("1000");
    setRate("18");
    setMode("exclusive");
    setTaxType("intra");
    setCopied(false);
  };

  const copyResult = async () => {
    if (!result) return;

    const lines = [
      "GST Calculation",
      `Calculation: GST ${mode}`,
      `GST Rate: ${rate}%`,
      `Taxable Amount: ${formatINR(result.taxableValue)}`,
      `GST Amount: ${formatINR(result.gstAmount)}`,
      ...(taxType === "intra"
        ? [`CGST: ${formatINR(result.cgst)}`, `SGST: ${formatINR(result.sgst)}`]
        : [`IGST: ${formatINR(result.igst)}`]),
      `Total: ${formatINR(result.totalAmount)}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* INPUT PANEL */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <Calculator className="h-6 w-6" />
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">GST Calculator</h2>
            <p className="text-sm text-slate-500">
              Free online GST calculation
            </p>
          </div>
        </div>

        {/* MODE */}

        <div className="mb-6">
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Calculation Type
          </label>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("exclusive")}
              className={`rounded-lg px-3 py-3 text-sm font-semibold transition ${
                mode === "exclusive"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              GST Exclusive
            </button>

            <button
              type="button"
              onClick={() => setMode("inclusive")}
              className={`rounded-lg px-3 py-3 text-sm font-semibold transition ${
                mode === "inclusive"
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              GST Inclusive
            </button>
          </div>
        </div>

        {/* AMOUNT */}

        <div className="mb-6">
          <label
            htmlFor="gst-amount"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            {mode === "exclusive"
              ? "Amount Before GST"
              : "Amount Including GST"}
          </label>

          <div className="relative">
            <IndianRupee className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="gst-amount"
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
              className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-lg font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* GST RATE */}

        <div className="mb-6">
          <label
            htmlFor="gst-rate"
            className="mb-3 block text-sm font-semibold text-slate-700"
          >
            GST Rate (%)
          </label>

          <div className="mb-3 grid grid-cols-4 gap-2">
            {GST_RATES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRate(String(item))}
                className={`rounded-lg border px-2 py-3 text-sm font-semibold transition ${
                  Number(rate) === item
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 text-slate-600 hover:border-indigo-300"
                }`}
              >
                {item}%
              </button>
            ))}
          </div>

          <input
            id="gst-rate"
            type="number"
            min="0"
            max="100"
            step="any"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="Custom GST rate"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <p className="mt-2 text-xs text-slate-500">
            Select a preset or enter the rate applicable to your product or
            service.
          </p>
        </div>

        {/* TAX TYPE */}

        <div className="mb-6">
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Tax Breakdown
          </label>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTaxType("intra")}
              className={`rounded-xl border p-3 text-left transition ${
                taxType === "intra"
                  ? "border-indigo-600 bg-indigo-50"
                  : "border-slate-200"
              }`}
            >
              <span className="block text-sm font-bold text-slate-900">
                CGST + SGST
              </span>
              <span className="text-xs text-slate-500">Intra-state</span>
            </button>

            <button
              type="button"
              onClick={() => setTaxType("inter")}
              className={`rounded-xl border p-3 text-left transition ${
                taxType === "inter"
                  ? "border-indigo-600 bg-indigo-50"
                  : "border-slate-200"
              }`}
            >
              <span className="block text-sm font-bold text-slate-900">
                IGST
              </span>
              <span className="text-xs text-slate-500">Inter-state</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Calculator
        </button>
      </div>

      {/* RESULT PANEL */}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="mb-6 text-xl font-bold text-slate-900">
          Calculation Results
        </h2>

        {!result ? (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
            Enter a valid amount and GST rate between 0% and 100%.
          </div>
        ) : (
          <>
            <div className="mb-6 rounded-2xl bg-indigo-600 p-6 text-white">
              <p className="text-sm text-indigo-100">
                Total Amount Including GST
              </p>

              <p className="mt-2 break-all text-3xl font-bold sm:text-4xl">
                {formatINR(result.totalAmount)}
              </p>

              <p className="mt-3 text-sm text-indigo-100">
                GST: {formatINR(result.gstAmount)}
              </p>
            </div>

            <div className="space-y-5">
              <ResultRow
                label="Taxable Amount"
                value={formatINR(result.taxableValue)}
              />

              <ResultRow
                label={`Total GST (${rate}%)`}
                value={formatINR(result.gstAmount)}
              />

              {taxType === "intra" ? (
                <>
                  <ResultRow
                    label={`CGST (${Number(rate) / 2}%)`}
                    value={formatINR(result.cgst)}
                  />
                  <ResultRow
                    label={`SGST (${Number(rate) / 2}%)`}
                    value={formatINR(result.sgst)}
                  />
                </>
              ) : (
                <ResultRow
                  label={`IGST (${rate}%)`}
                  value={formatINR(result.igst)}
                />
              )}
            </div>

            <div className="my-6 border-t border-dashed border-slate-200" />

            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-slate-900">Grand Total</span>

              <span className="text-xl font-bold text-indigo-600">
                {formatINR(result.totalAmount)}
              </span>
            </div>

            <button
              type="button"
              onClick={copyResult}
              className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo-600"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Results
                </>
              )}
            </button>
          </>
        )}

        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          This calculator provides estimates only. Verify applicable GST rates
          and tax treatment before invoicing.
        </p>
      </div>
    </div>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-right text-sm font-bold text-slate-900">
        {value}
      </span>
    </div>
  );
}
