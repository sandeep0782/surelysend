import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Profit Margin Calculator for Business | SurelySend",
  description: "Calculate profit margin and profit amount using product cost and selling price.",
  alternates: {
    canonical: "https://surelysend.com/tools/profit-margin-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Profit Margin Calculator for Business | SurelySend",
    description: "Calculate profit margin and profit amount using product cost and selling price.",
    url: "https://surelysend.com/tools/profit-margin-calculator",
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
    title: "Profit Margin Calculator for Business | SurelySend",
    description: "Calculate profit margin and profit amount using product cost and selling price.",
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
