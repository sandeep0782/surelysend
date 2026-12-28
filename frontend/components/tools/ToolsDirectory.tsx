"use client";

import SurelySendFooter from "@/components/layout/SurelySendFooter";
import { DirectoryGuide } from "@/components/public/PublicEditorial";
import { sortToolsByPriority } from "./tool-priority";
import SurelySendHeader from "@/components/layout/SurelySendHeader";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlignLeft,
  ArrowDownAZ,
  BadgePercent,
  Banknote,
  Binary,
  Bot,
  Braces,
  CalendarCheck,
  CaseUpper,
  Clock,
  Code,
  CodeXml,
  Contact,
  Crop,
  Dices,
  FileCode,
  FileImage,
  FileSearch,
  FileSpreadsheet,
  Fingerprint,
  GitCompare,
  Image as ImageIcon,
  Info,
  KeyRound,
  Layers,
  Link as LinkIcon,
  ListFilter,
  ListOrdered,
  Mail,
  MessageCircle,
  MessageSquareText,
  Minimize,
  Network,
  PaintBucket,
  Palette,
  Pipette,
  QrCode,
  Regex,
  Replace,
  RotateCw,
  Ruler,
  Share2,
  Shield,
  Stamp,
  Table,
  TextSearch,
  Timer,
  Type as TypeIcon,

  Search,
  ArrowRight,
  Calculator,
  Receipt,
  ReceiptText,
  FileText,
  TrendingUp,
  Percent,
  ChartColumn,
  Tags,
  ShoppingCart,
  Package,
  Store,
  ShoppingBag,
  Landmark,
  ChartNoAxesCombined,
  Coins,
  Wallet,
  BriefcaseBusiness,
  House,
  CalendarDays,
  CalendarRange,
  ImageDown,
  Scan,
  Images,
  Files,
  Scissors,
  ScanLine,
  type LucideIcon,
} from "lucide-react";
import { categories, tools, type ToolCategory } from "./toolsData";

export const iconMap: Record<string, LucideIcon> = {
  "align-left": AlignLeft,
  "arrow-down-a-z": ArrowDownAZ,
  "badge-percent": BadgePercent,
  "banknote": Banknote,
  "binary": Binary,
  "bot": Bot,
  "braces": Braces,
  "calculator": Calculator,
  "calendar-check": CalendarCheck,
  "case-upper": CaseUpper,
  "clock": Clock,
  "code": Code,
  "code-xml": CodeXml,
  "contact": Contact,
  "crop": Crop,
  "dices": Dices,
  "file-code": FileCode,
  "file-image": FileImage,
  "file-search": FileSearch,
  "file-spreadsheet": FileSpreadsheet,
  "fingerprint": Fingerprint,
  "git-compare": GitCompare,
  "image": ImageIcon,
  "info": Info,
  "key-round": KeyRound,
  "layers": Layers,
  "link": LinkIcon,
  "list-filter": ListFilter,
  "list-ordered": ListOrdered,
  "mail": Mail,
  "message-circle": MessageCircle,
  "message-square-text": MessageSquareText,
  "minimize": Minimize,
  "network": Network,
  "paint-bucket": PaintBucket,
  "palette": Palette,
  "pipette": Pipette,
  "qr-code": QrCode,
  "regex": Regex,
  "replace": Replace,
  "rotate-cw": RotateCw,
  "ruler": Ruler,
  "share-2": Share2,
  "shield": Shield,
  "stamp": Stamp,
  "table": Table,
  "text-search": TextSearch,
  "timer": Timer,
  "type": TypeIcon,

  receipt: Receipt,
  "receipt-text": ReceiptText,
  "file-text": FileText,
  search: Search,
  "trending-up": TrendingUp,
  percent: Percent,
  "chart-column": ChartColumn,
  tags: Tags,
  "shopping-cart": ShoppingCart,
  package: Package,
  store: Store,
  "shopping-bag": ShoppingBag,
  landmark: Landmark,
  "chart-no-axes-combined": ChartNoAxesCombined,
  coins: Coins,
  wallet: Wallet,
  "briefcase-business": BriefcaseBusiness,
  house: House,
  "calendar-days": CalendarDays,
  "calendar-range": CalendarRange,
  "image-down": ImageDown,
  scan: Scan,
  images: Images,
  files: Files,
  scissors: Scissors,
  "scan-line": ScanLine,
};

export default function ToolsDirectory() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All Tools" | ToolCategory>(
    "All Tools",
  );

  const filteredTools = useMemo(() => {
    const query = search.trim().toLowerCase();

    return sortToolsByPriority(tools.filter((tool) => {
      const matchesCategory =
        tool.status === "live" && (category === "All Tools" || tool.category === category);

      const matchesSearch =
        !query ||
        `${tool.name} ${tool.description} ${tool.category}`
          .toLowerCase()
          .includes(query);

      return matchesCategory && matchesSearch;
    }));
  }, [search, category]);

  const liveCount = tools.filter((tool) => tool.status === "live").length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* HEADER - Same as SurelySend homepage */}
      <SurelySendHeader />

      <main>
      {/* HERO */}

      <section className="bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-5 py-14 text-center">
        <div className="mx-auto max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
            Free Online Tools
          </p>

          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Free Calculators & Online Tools
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600">
            Use free tools for GST, business, online sales and money. Edit images, work with PDFs and solve daily maths problems. No sign-up needed.
          </p>

          <div className="mx-auto mt-8 max-w-xl">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search calculators and tools..."
                aria-label="Search tools"
                className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-5 text-sm shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            {liveCount} free tools available now
          </p>
        </div>
      </section>

      {/* FILTERS */}

      <section className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-8 flex flex-wrap gap-2">
          {categories.filter(item => item === "All Tools" || tools.some(tool => tool.status === "live" && tool.category === item)).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                category === item
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* TOOLS GRID */}

        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">
            {category === "All Tools"
              ? "Browse All Tools"
              : `${category} Tools`}
          </h2>

          <span className="text-sm text-slate-500">
            {filteredTools.length} tools
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Search className="mx-auto mb-4 h-9 w-9 text-slate-300" />
            <p className="font-semibold">No tools found</p>
            <p className="mt-2 text-sm text-slate-500">
              Try another search or category.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredTools.map((tool) => {
              const Icon = iconMap[tool.icon] ?? Calculator;

              const isLive = tool.status === "live";

              const content = (
                <>
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                      <Icon className="h-6 w-6" />
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        isLive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {isLive ? "Available" : "Coming Soon"}
                    </span>
                  </div>

                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
                    {tool.category}
                  </p>

                  <h3 className="text-lg font-bold text-slate-900">
                    {tool.name}
                  </h3>

                  <p className="mt-3 flex-1 text-sm leading-6 text-slate-500">
                    {tool.description}
                  </p>

                  <div
                    className={`mt-6 flex items-center gap-2 text-sm font-semibold ${
                      isLive ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {isLive ? "Open Tool" : "Coming Soon"}
                    {isLive && <ArrowRight className="h-4 w-4" />}
                  </div>
                </>
              );

              const className =
                "flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition";

              return isLive ? (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className={`${className} hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg`}
                >
                  {content}
                </Link>
              ) : (
                <div key={tool.href} className={`${className} opacity-85`}>
                  {content}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <DirectoryGuide />
      </main>
      <SurelySendFooter />
    </div>
  );
}
