"use client";

import { useEffect, useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { finalToolContent } from "@/lib/tool-seo-data";
import { CalendarDays, Cake, RotateCcw } from "lucide-react";

type DateParts = { year: number; month: number; day: number };

function parseDate(value: string): DateParts | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) return null;
  return { year, month, day };
}

function dateValue(date: DateParts) {
  return Date.UTC(date.year, date.month - 1, date.day);
}

function daysBetween(a: DateParts, b: DateParts) {
  return Math.round((dateValue(b) - dateValue(a)) / 86400000);
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addYearsClamped(date: DateParts, years: number): DateParts {
  const year = date.year + years;
  return { year, month: date.month, day: Math.min(date.day, daysInMonth(year, date.month)) };
}

function addMonthsClamped(date: DateParts, months: number): DateParts {
  const monthIndex = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

function formatDate(date: DateParts) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(dateValue(date)));
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function AgeCalculator() {
  const [birthDate, setBirthDate] = useState("");
  const [asOfDate, setAsOfDate] = useState("");

  // Reading the current date after mount avoids Next.js 16 prerender-time errors.
  useEffect(() => {
    const timer = window.setTimeout(() => setAsOfDate(todayLocal()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const result = useMemo(() => {
    const birth = parseDate(birthDate);
    const asOf = parseDate(asOfDate);
    if (!birth || !asOf) return null;
    if (dateValue(birth) > dateValue(asOf)) return { error: "Date of birth cannot be after the calculation date." } as const;

    let years = asOf.year - birth.year;
    if (dateValue(addYearsClamped(birth, years)) > dateValue(asOf)) years--;
    const afterYears = addYearsClamped(birth, years);
    let months = (asOf.year - afterYears.year) * 12 + asOf.month - afterYears.month;
    if (dateValue(addMonthsClamped(afterYears, months)) > dateValue(asOf)) months--;
    const afterMonths = addMonthsClamped(afterYears, months);
    const days = daysBetween(afterMonths, asOf);

    let nextBirthday = addYearsClamped(birth, asOf.year - birth.year);
    if (dateValue(nextBirthday) < dateValue(asOf)) nextBirthday = addYearsClamped(birth, asOf.year - birth.year + 1);

    const totalDays = daysBetween(birth, asOf);
    return {
      years, months, days, totalDays,
      totalWeeks: Math.floor(totalDays / 7),
      totalMonths: years * 12 + months,
      nextBirthday,
      daysUntilBirthday: daysBetween(asOf, nextBirthday),
    } as const;
  }, [birthDate, asOfDate]);

  function reset() {
    setBirthDate("");
    setAsOfDate(todayLocal());
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CalendarDays size={17} /> Free Tools</p>
          <h1 className="text-3xl font-bold text-slate-900">Age Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">Calculate your exact age in years, months and days, plus the time until your next birthday.</p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="mb-5 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Enter Dates</h2>
              <button type="button" onClick={reset} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RotateCcw size={15} /> Reset</button>
            </div>
            <div className="space-y-5">
              <div>
                <label htmlFor="birthDate" className="mb-2 block text-sm font-semibold text-slate-700">Date of Birth</label>
                <input id="birthDate" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="asOfDate" className="mb-2 block text-sm font-semibold text-slate-700">Calculate Age As Of</label>
                <input id="asOfDate" type="date" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)} className={inputClass} />
                <button type="button" onClick={() => setAsOfDate(todayLocal())} className="mt-2 text-sm font-semibold text-emerald-700 hover:underline">Use today&apos;s date</button>
              </div>
            </div>
            <p className="mt-6 text-xs leading-5 text-slate-500">Dates are calculated by calendar day, without time of birth or time-zone offsets. For 29 February birthdays, the calculator uses 28 February in non-leap years.</p>
          </section>

          <section className="space-y-5 lg:col-span-3" aria-live="polite">
            {result && "error" in result ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{result.error}</div>
            ) : result ? (
              <>
                <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Cake size={18} /> Your Exact Age</p>
                  <div className="grid grid-cols-3 gap-3">
                    {([["Years", result.years], ["Months", result.months], ["Days", result.days]] as const).map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-emerald-50 px-3 py-5 text-center">
                        <p className="text-3xl font-bold text-emerald-800">{value}</p>
                        <p className="mt-1 text-xs font-medium text-emerald-700">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {([["Total Months", result.totalMonths.toLocaleString("en-IN")], ["Total Weeks", result.totalWeeks.toLocaleString("en-IN")], ["Total Days", result.totalDays.toLocaleString("en-IN")]] as const).map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="mt-2 text-xl font-bold text-slate-900">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-3 text-base font-bold text-slate-900">Next Birthday</h2>
                  <p className="text-xl font-bold text-emerald-700">{formatDate(result.nextBirthday)}</p>
                  <p className="mt-2 text-sm text-slate-600">{result.daysUntilBirthday === 0 ? "Your birthday is today!" : `${result.daysUntilBirthday} day${result.daysUntilBirthday === 1 ? "" : "s"} remaining`}</p>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                <CalendarDays className="mx-auto mb-3 text-emerald-600" size={32} />
                Select your date of birth to see your age and birthday countdown.
              </div>
            )}
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="Age Calculator" data={finalToolContent["age-calculator"]} />
      </div>
    </main>
  );
}
