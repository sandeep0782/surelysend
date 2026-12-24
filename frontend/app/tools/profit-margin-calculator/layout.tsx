import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Profit Margin Calculator for Business | SurelySend",
  description: "Calculate profit margin and profit amount using product cost and selling price.",
  alternates: {
    canonical: "https://surelysend.com/tools/profit-margin-calculator",
  },
  openGraph: {
    title: "Profit Margin Calculator for Business | SurelySend",
    description: "Calculate profit margin and profit amount using product cost and selling price.",
    url: "https://surelysend.com/tools/profit-margin-calculator",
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
