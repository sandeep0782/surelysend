import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "FD Calculator - Fixed Deposit Calculator India | SurelySend",
  description: "Estimate fixed deposit maturity value and interest earnings using deposit amount, interest rate and tenure.",
  alternates: {
    canonical: "https://surelysend.com/tools/fd-calculator",
  },
  openGraph: {
    title: "FD Calculator - Fixed Deposit Calculator India | SurelySend",
    description: "Estimate fixed deposit maturity value and interest earnings using deposit amount, interest rate and tenure.",
    url: "https://surelysend.com/tools/fd-calculator",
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
