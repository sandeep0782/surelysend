import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Markup Calculator - Calculate Selling Price | SurelySend",
  description: "Calculate markup percentage and selling price using product cost to support business pricing decisions.",
  alternates: {
    canonical: "https://surelysend.com/tools/markup-calculator",
  },
  openGraph: {
    title: "Markup Calculator - Calculate Selling Price | SurelySend",
    description: "Calculate markup percentage and selling price using product cost to support business pricing decisions.",
    url: "https://surelysend.com/tools/markup-calculator",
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
