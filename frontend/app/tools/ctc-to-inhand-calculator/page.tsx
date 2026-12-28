"use client";

import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Calculator, RotateCcw, Wallet, Info } from "lucide-react";

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);

type Inputs = {
  ctc: string;
  basicPercent: string;
  hraPercent: string;
  employerPf: string;
  employeePf: string;
  gratuity: string;
  variablePay: string;
  professionalTax: string;
  annualIncomeTax: string;
  otherMonthlyDeduction: string;
};

const defaults: Inputs = {
  ctc: "1200000",
  basicPercent: "40",
  hraPercent: "50",
  employerPf: "12",
  employeePf: "12",
  gratuity: "4.81",
  variablePay: "0",
  professionalTax: "200",
  annualIncomeTax: "0",
  otherMonthlyDeduction: "0",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

export default function CtcToInHandCalculator() {
  const [form, setForm] = useState<Inputs>(defaults);
  const set = (key: keyof Inputs, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const result = useMemo(() => {
    const n = (key: keyof Inputs) => Math.max(0, Number(form[key]) || 0);
    const ctc = n("ctc");
    const basic = ctc * Math.min(n("basicPercent"), 100) / 100;
    const hra = basic * Math.min(n("hraPercent"), 100) / 100;
    const employerPf = basic * n("employerPf") / 100;
    const employeePf = basic * n("employeePf") / 100;
    const gratuity = basic * n("gratuity") / 100;
    const variablePay = Math.min(n("variablePay"), ctc);
    const annualGross = Math.max(0, ctc - employerPf - gratuity);
    const fixedGross = Math.max(0, annualGross - variablePay);
    const specialAllowance = Math.max(0, fixedGross - basic - hra);
    const monthlyGross = fixedGross / 12;
    const professionalTax = n("professionalTax");
    const monthlyIncomeTax = n("annualIncomeTax") / 12;
    const otherDeduction = n("otherMonthlyDeduction");
    const monthlyDeductions =
      employeePf / 12 + professionalTax + monthlyIncomeTax + otherDeduction;
    const monthlyInHand = monthlyGross - monthlyDeductions;
    const annualInHand = monthlyInHand * 12 + variablePay;
    return {
      ctc, basic, hra, employerPf, employeePf, gratuity, variablePay,
      annualGross, fixedGross, specialAllowance, monthlyGross,
      professionalTax, monthlyIncomeTax, otherDeduction,
      monthlyDeductions, monthlyInHand, annualInHand,
    };
  }, [form]);

  const fields: { key: keyof Inputs; label: string; suffix?: string; hint?: string }[] = [
    { key: "ctc", label: "Annual CTC (₹)" },
    { key: "basicPercent", label: "Basic Salary (% of CTC)", suffix: "%" },
    { key: "hraPercent", label: "HRA (% of Basic)", suffix: "%" },
    { key: "employerPf", label: "Employer PF (% of Basic)", suffix: "%" },
    { key: "employeePf", label: "Employee PF (% of Basic)", suffix: "%" },
    { key: "gratuity", label: "Gratuity Provision (% of Basic)", suffix: "%" },
    { key: "variablePay", label: "Annual Variable / Bonus Included in CTC (₹)" },
    { key: "professionalTax", label: "Professional Tax per Month (₹)" },
    { key: "annualIncomeTax", label: "Estimated Annual Income Tax / TDS (₹)", hint: "Enter your own estimate; this tool does not calculate tax slabs." },
    { key: "otherMonthlyDeduction", label: "Other Monthly Deductions (₹)" },
  ];

  const rows: [string, number][] = [
    ["Annual CTC", result.ctc],
    ["Basic Salary (annual)", result.basic],
    ["HRA (annual)", result.hra],
    ["Special / Other Allowance (annual)", result.specialAllowance],
    ["Employer PF included in CTC", result.employerPf],
    ["Gratuity provision included in CTC", result.gratuity],
    ["Annual variable pay (excluded from regular monthly salary)", result.variablePay],
    ["Fixed gross salary (annual)", result.fixedGross],
    ["Gross monthly salary", result.monthlyGross],
    ["Employee PF (monthly)", result.employeePf / 12],
    ["Professional Tax (monthly)", result.professionalTax],
    ["Income Tax / TDS (monthly)", result.monthlyIncomeTax],
    ["Other deductions (monthly)", result.otherDeduction],
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <Calculator size={17} /> Finance Tools
          </p>
          <h1 className="text-3xl font-bold text-slate-900">CTC to In-Hand Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">
            Estimate your monthly take-home salary from your annual Cost to Company (CTC).
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Salary Details</h2>
              <button type="button" onClick={() => setForm(defaults)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <RotateCcw size={15} /> Reset
              </button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.key}>
                  <label htmlFor={field.key} className={labelClass}>{field.label}</label>
                  <input id={field.key} type="number" min="0" step="any"
                    className={inputClass} value={form[field.key]}
                    onChange={(e) => set(field.key, e.target.value)} />
                  {field.hint && <p className="mt-1 text-xs text-slate-500">{field.hint}</p>}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-emerald-700">
                <Wallet size={18} /> Estimated Monthly In-Hand
              </div>
              <p className={`text-3xl font-bold ${result.monthlyInHand < 0 ? "text-red-600" : "text-slate-900"}`}>
                {money(result.monthlyInHand)}
              </p>
              <p className="mt-2 text-xs text-slate-500">Regular monthly take-home, excluding variable pay.</p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
                <div>
                  <p className="text-xs text-slate-500">Gross Monthly</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{money(result.monthlyGross)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Monthly Deductions</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{money(result.monthlyDeductions)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Annual In-Hand*</p>
                  <p className="mt-1 text-lg font-bold text-emerald-700">{money(result.annualInHand)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Monthly CTC</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{money(result.ctc / 12)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-900">Salary Breakdown</h2>
              <div className="space-y-3">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-b border-slate-100 pb-2 text-sm">
                    <span className="text-slate-600">{label}</span>
                    <span className="shrink-0 font-semibold text-slate-900">{money(value)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              <Info size={19} className="mt-0.5 shrink-0" />
              <p>
                Estimates only. Assumes employer PF and gratuity are included in CTC,
                employee PF is deducted from salary, and variable pay is paid separately.
                *Annual in-hand assumes full variable pay is received without extra tax.
                Actual payroll depends on salary structure, PF ceilings, state professional
                tax, income-tax regime, exemptions, and employer policies. If basic plus HRA
                exceeds fixed gross, the special allowance is shown as zero rather than negative.
              </p>
            </div>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="ctc-to-inhand-calculator" />
      </div>
    </main>
  );
}
