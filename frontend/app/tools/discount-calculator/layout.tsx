import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Discount Calculator - Calculate Sale Price | SurelySend",
  description: "Calculate discount amounts, final selling prices and savings using original prices and discount percentages.",
  alternates: {
    canonical: "https://surelysend.com/tools/discount-calculator",
  },
  openGraph: {
    title: "Discount Calculator - Calculate Sale Price | SurelySend",
    description: "Calculate discount amounts, final selling prices and savings using original prices and discount percentages.",
    url: "https://surelysend.com/tools/discount-calculator",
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
