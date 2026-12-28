import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Break Even Calculator for Business | SurelySend",
  description: "Calculate your break-even point using fixed costs, variable costs and selling price to plan business profitability.",
  alternates: {
    canonical: "https://surelysend.com/tools/break-even-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Break Even Calculator for Business | SurelySend",
    description: "Calculate your break-even point using fixed costs, variable costs and selling price to plan business profitability.",
    url: "https://surelysend.com/tools/break-even-calculator",
    siteName: "SurelySend",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "SurelySend logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Break Even Calculator for Business | SurelySend",
    description: "Calculate your break-even point using fixed costs, variable costs and selling price to plan business profitability.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

export default function ToolLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}<SurelySendFooter /></>;
}
