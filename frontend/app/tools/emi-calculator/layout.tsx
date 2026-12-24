import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "EMI Calculator India - Calculate Loan EMI | SurelySend",
  description: "Calculate estimated monthly loan EMI using loan amount, interest rate and repayment tenure.",
  alternates: {
    canonical: "https://surelysend.com/tools/emi-calculator",
  },
  openGraph: {
    title: "EMI Calculator India - Calculate Loan EMI | SurelySend",
    description: "Calculate estimated monthly loan EMI using loan amount, interest rate and repayment tenure.",
    url: "https://surelysend.com/tools/emi-calculator",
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
