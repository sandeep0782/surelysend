import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Date Difference Calculator Online | SurelySend",
  description: "Calculate the difference between two dates in days, months and years with this free online date calculator.",
  alternates: {
    canonical: "https://surelysend.com/tools/date-difference-calculator",
  },
  openGraph: {
    title: "Date Difference Calculator Online | SurelySend",
    description: "Calculate the difference between two dates in days, months and years with this free online date calculator.",
    url: "https://surelysend.com/tools/date-difference-calculator",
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
