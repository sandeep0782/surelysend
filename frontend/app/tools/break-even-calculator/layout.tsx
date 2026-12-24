import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Break Even Calculator for Business | SurelySend",
  description: "Calculate your break-even point using fixed costs, variable costs and selling price to plan business profitability.",
  alternates: {
    canonical: "https://surelysend.com/tools/break-even-calculator",
  },
  openGraph: {
    title: "Break Even Calculator for Business | SurelySend",
    description: "Calculate your break-even point using fixed costs, variable costs and selling price to plan business profitability.",
    url: "https://surelysend.com/tools/break-even-calculator",
    siteName: "SurelySend",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ToolLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
