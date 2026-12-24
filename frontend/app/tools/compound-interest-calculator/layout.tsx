import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Compound Interest Calculator India | SurelySend",
  description: "Calculate compound interest and estimated investment growth using principal amount, interest rate and investment duration.",
  alternates: {
    canonical: "https://surelysend.com/tools/compound-interest-calculator",
  },
  openGraph: {
    title: "Compound Interest Calculator India | SurelySend",
    description: "Calculate compound interest and estimated investment growth using principal amount, interest rate and investment duration.",
    url: "https://surelysend.com/tools/compound-interest-calculator",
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
