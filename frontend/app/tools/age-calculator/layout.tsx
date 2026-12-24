import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Age Calculator - Calculate Age Online | SurelySend",
  description: "Calculate your exact age in years, months and days using your date of birth with this free online age calculator.",
  alternates: {
    canonical: "https://surelysend.com/tools/age-calculator",
  },
  openGraph: {
    title: "Age Calculator - Calculate Age Online | SurelySend",
    description: "Calculate your exact age in years, months and days using your date of birth with this free online age calculator.",
    url: "https://surelysend.com/tools/age-calculator",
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
