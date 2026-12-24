import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Percentage Calculator Online | SurelySend",
  description: "Calculate percentages, percentage increases, decreases and everyday percentage calculations online.",
  alternates: {
    canonical: "https://surelysend.com/tools/percentage-calculator",
  },
  openGraph: {
    title: "Percentage Calculator Online | SurelySend",
    description: "Calculate percentages, percentage increases, decreases and everyday percentage calculations online.",
    url: "https://surelysend.com/tools/percentage-calculator",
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
