"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Calculator, Search } from "lucide-react";
import { categories, tools, type ToolCategory } from "./toolsData";
import { iconMap } from "./ToolsDirectory";

const available = tools.filter(tool => tool.status === "live");
const featuredSlugs = [
  "gst-calculator", "profit-margin-calculator",
  "marketplace-profit-calculator", "emi-calculator",
  "gst-invoice-generator", "sip-calculator",
  "ctc-to-inhand-calculator", "image-compressor",
  "pdf-merge", "age-calculator",
  "flipkart-label-cropper", "image-resizer",
];
const rank = new Map(featuredSlugs.map((slug, index) => ["/tools/" + slug, index]));
const featured = [...available].sort((a, b) =>
  (rank.get(a.href) ?? 1000) - (rank.get(b.href) ?? 1000)
).slice(0, 12);
const activeCategories = categories.filter(category =>
  category === "All Tools" || available.some(tool => tool.category === category)
);

export default function HomeTools() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All Tools" | ToolCategory>("All Tools");
  const query = search.trim().toLowerCase();
  const isFiltered = Boolean(query) || category !== "All Tools";
  const matches = available.filter(tool =>
    (category === "All Tools" || category === tool.category) &&
    query.split(/\s+/).every(word =>
      (tool.name + " " + tool.description + " " + tool.category).toLowerCase().includes(word)
    )
  );
  const shown = isFiltered ? matches : featured;

  return (
    <section id="free-tools" aria-labelledby="home-tools-title"
      className="scroll-mt-24 border-y border-slate-100 bg-slate-50/80 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 id="home-tools-title" className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Free Online Tools
            </h2>
            <p className="mt-2 text-sm text-slate-500 sm:text-base">
              Calculators and everyday business utilities. No sign-up needed.
            </p>
          </div>
          <div className="relative w-full sm:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input type="search" aria-label="Search free tools"
              value={search} onChange={event => setSearch(event.target.value)}
              placeholder="Search calculators and tools..."
              className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" />
          </div>
        </div>
        <div aria-label="Tool categories" role="group" className="mt-7 flex flex-wrap gap-2">
          {activeCategories.map(item => (
            <button key={item} type="button" aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={"rounded-full border px-4 py-2 text-sm font-medium transition " +
                (category === item
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700")}>
              {item}
            </button>
          ))}
        </div>
        <div className="mb-3 mt-7 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            {isFiltered ? "Search results" : "Featured tools"}
          </h3>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span aria-live="polite">{isFiltered ? matches.length + " tools found" : "Showing " + shown.length + " of " + available.length + " tools"}</span>
            {isFiltered && <button type="button" className="font-medium text-emerald-700 hover:underline"
              onClick={() => { setSearch(""); setCategory("All Tools"); }}>Clear filters</button>}
          </div>
        </div>
        {shown.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No tools found. Try a different search or category.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map(tool => {
              const Icon = iconMap[tool.icon] ?? Calculator;
              return (
                <Link key={tool.href} href={tool.href}
                  className="group flex h-full min-h-36 flex-col rounded-xl border border-slate-200 bg-white p-4 transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-emerald-600">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-slate-400 group-hover:text-emerald-600" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700">{tool.name}</h4>
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">{tool.description}</p>
                </Link>
              );
            })}
          </div>
        )}
        <div className="mt-7 text-center">
          <Link href="/tools" className="inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-white px-6 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50">
            Explore All Free Tools <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
