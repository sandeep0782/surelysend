"use client";

import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
const GST_RATES = [0, 5, 12, 18, 28, 40];

export default function ReverseGSTCalculator() {
  const [amount, setAmount] = useState("1180");
  const [gstRate, setGstRate] = useState(18);
  const [taxType, setTaxType] = useState<"intra" | "inter">("intra");

  const inclusivePrice = Math.max(0, Number(amount) || 0);

  const taxableValue = inclusivePrice / (1 + gstRate / 100);
  const gstAmount = inclusivePrice - taxableValue;

  const cgst = gstAmount / 2;
  const sgst = gstAmount / 2;
  const igst = gstAmount;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);

  return (
    <>
      <SurelySendHeader />
      <main className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow-sm md:p-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Reverse GST Calculator
        </h1>

        <p className="mt-2 text-gray-500">
          Calculate the taxable value and GST from a GST-inclusive price.
        </p>

        <div className="mt-8 space-y-6">
          <div>
            <label
              htmlFor="inclusive-price"
              className="mb-2 block text-sm font-medium"
            >
              Price Including GST (₹)
            </label>

            <input
              id="inclusive-price"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
              placeholder="Enter amount"
            />
          </div>

          <div>
            <label className="mb-3 block text-sm font-medium">GST Rate</label>

            <div className="flex flex-wrap gap-3">
              {GST_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setGstRate(rate)}
                  className={`rounded-lg border px-5 py-2 font-medium transition ${
                    gstRate === rate
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
            <label htmlFor="verified-gst-rate" className="mt-3 block text-sm font-medium">GST rate (%) — editable</label>
            <input id="verified-gst-rate" type="number" min="0" max="100" step="any"
              value={gstRate} onChange={(e) => setGstRate(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
              className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-emerald-500" />
            <p className="mt-1 text-xs text-slate-500">Enter the verified applicable rate. Presets are examples, including historical rates; not a product tariff.</p>
          </div>

          <div>
            <label className="mb-3 block text-sm font-medium">
              Transaction Type
            </label>

            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as "intra" | "inter")}
              className="w-full rounded-lg border border-gray-300 px-4 py-3"
            >
              <option value="intra">Within State (CGST + SGST)</option>
              <option value="inter">Interstate (IGST)</option>
            </select>
          </div>
        </div>

        <div className="mt-8 rounded-xl bg-gray-50 p-6">
          <h2 className="mb-5 text-xl font-semibold">Reverse GST Calculation Results</h2>

          <div className="space-y-4">
            <ResultRow
              label="Taxable Value"
              value={formatCurrency(taxableValue)}
            />

            <ResultRow
              label={`Total GST (${gstRate}%)`}
              value={formatCurrency(gstAmount)}
            />

            {taxType === "intra" ? (
              <>
                <ResultRow
                  label={`CGST (${gstRate / 2}%)`}
                  value={formatCurrency(cgst)}
                />
                <ResultRow
                  label={`SGST (${gstRate / 2}%)`}
                  value={formatCurrency(sgst)}
                />
              </>
            ) : (
              <ResultRow
                label={`IGST (${gstRate}%)`}
                value={formatCurrency(igst)}
              />
            )}

            <div className="border-t border-gray-200 pt-4">
              <ResultRow
                label="Total Price Including GST"
                value={formatCurrency(inclusivePrice)}
                bold
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setAmount("1180");
            setGstRate(18);
            setTaxType("intra");
          }}
          className="mt-6 w-full rounded-lg border border-gray-300 py-3 font-medium hover:bg-gray-100"
        >
          Reset Calculator
        </button>
      </div>
        <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
          <LiveToolGuide slug="reverse-gst" />
        </div>
      </main>
    </>
  );
}

function ResultRow({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={bold ? "font-semibold" : "text-gray-600"}>{label}</span>

      <span className={bold ? "text-lg font-bold" : "font-medium"}>
        {value}
      </span>
    </div>
  );
}
