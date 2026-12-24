import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "CTC to In-Hand Salary Calculator India | SurelySend",
  description: "Estimate your monthly take-home salary from annual CTC using salary components and applicable deductions.",
  alternates: {
    canonical: "https://surelysend.com/tools/ctc-to-inhand-calculator",
  },
  openGraph: {
    title: "CTC to In-Hand Salary Calculator India | SurelySend",
    description: "Estimate your monthly take-home salary from annual CTC using salary components and applicable deductions.",
    url: "https://surelysend.com/tools/ctc-to-inhand-calculator",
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
