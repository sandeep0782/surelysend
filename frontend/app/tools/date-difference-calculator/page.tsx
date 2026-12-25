"use client";

import { useMemo, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { finalToolContent } from "@/lib/tool-seo-data";
import { CalendarDays, ArrowLeftRight, RotateCcw } from "lucide-react";

const DAY_MS = 86_400_000;
const initialStart = "2026-01-01";
const initialEnd = "2026-12-31";

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function daysInMonth(year: number, month: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, month + 1, 0);
  return d.getUTCDate();
}

function addMonthsClamped(date: Date, months: number): Date {
  const index = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const day = Math.min(date.getUTCDate(), daysInMonth(year, month));
  const result = new Date(0);
  result.setUTCFullYear(year, month, day);
  result.setUTCHours(0, 0, 0, 0);
  return result;
}

function calendarDifference(a: Date, b: Date) {
  const start = a.getTime() <= b.getTime() ? a : b;
  const end = a.getTime() <= b.getTime() ? b : a;
  const totalDays = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  if (addMonthsClamped(start, months).getTime() > end.getTime()) months--;
  const anchor = addMonthsClamped(start, months);
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: Math.round((end.getTime() - anchor.getTime()) / DAY_MS),
    totalDays,
    weeks: Math.floor(totalDays / 7),
    remainingDays: totalDays % 7,
    inclusiveDays: totalDays + 1,
  };
}

const numberFormat = new Intl.NumberFormat("en-IN");

export default function DateDifferenceCalculator() {
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [includeEnd, setIncludeEnd] = useState(false);

  const result = useMemo(() => {
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    if (!start || !end) return null;
    return calendarDifference(start, end);
  }, [startDate, endDate]);

  const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CalendarDays size={17} /> Free Utility Tools</p>
          <h1 className="text-3xl font-bold text-slate-900">Date Difference Calculator</h1>
          <p className="mt-2 text-sm text-slate-600">Find the exact difference between two dates in years, months, days and weeks.</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Select Dates</h2>
              <button type="button" onClick={() => { setStartDate(initialStart); setEndDate(initialEnd); setIncludeEnd(false); }} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RotateCcw size={16} /> Reset</button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label htmlFor="startDate" className="mb-2 block text-sm font-semibold text-slate-700">Start Date</label><input id="startDate" type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
              <div><label htmlFor="endDate" className="mb-2 block text-sm font-semibold text-slate-700">End Date</label><input id="endDate" type="date" className={inputClass} value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
            </div>
            <button type="button" onClick={() => { setStartDate(endDate); setEndDate(startDate); }} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"><ArrowLeftRight size={16} /> Swap Dates</button>
            <label className="mt-6 flex cursor-pointer items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={includeEnd} onChange={(e) => setIncludeEnd(e.target.checked)} className="h-4 w-4 accent-emerald-600" /> Include both start and end dates in the day count</label>
            <p className="mt-3 text-xs leading-5 text-slate-500">Calendar years, months and days are calculated using the earlier date as the starting point. Inclusive counting affects the total-day figure only.</p>
          </section>
          <section className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-900">Date Difference</h2>
              {result ? <>
                <div className="grid grid-cols-3 gap-2">
                  {([{ label: "Years", value: result.years }, { label: "Months", value: result.months }, { label: "Days", value: result.days }]).map((item) => <div key={item.label} className="rounded-xl bg-emerald-50 px-2 py-4 text-center"><p className="text-2xl font-bold text-emerald-700">{item.value}</p><p className="mt-1 text-xs text-slate-600">{item.label}</p></div>)}
                </div>
                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm">
                  <div className="flex justify-between gap-3"><span className="text-slate-600">Total Days{includeEnd ? " (inclusive)" : ""}</span><strong>{numberFormat.format(includeEnd ? result.inclusiveDays : result.totalDays)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-600">Complete Weeks</span><strong>{numberFormat.format(Math.floor((includeEnd ? result.inclusiveDays : result.totalDays) / 7))}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-600">Remaining Days After Weeks</span><strong>{(includeEnd ? result.inclusiveDays : result.totalDays) % 7}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-600">Approximate Hours</span><strong>{numberFormat.format((includeEnd ? result.inclusiveDays : result.totalDays) * 24)}</strong></div>
                </div>
              </> : <p className="text-sm text-red-600">Please select two valid dates.</p>}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">Dates are calculated as UTC calendar dates to avoid daylight-saving-time errors. Hour counts represent 24-hour calendar days, not elapsed clock hours across time-zone changes.</div>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="Date Difference Calculator" data={finalToolContent["date-difference-calculator"]} />
      </div>
    </main>
  );
}
