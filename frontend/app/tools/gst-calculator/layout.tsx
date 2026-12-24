import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "GST Calculator India - Calculate GST Online | SurelySend",
  description: "Calculate GST amounts and prices inclusive or exclusive of GST using applicable tax rates.",
  alternates: {
    canonical: "https://surelysend.com/tools/gst-calculator",
  },
  openGraph: {
    title: "GST Calculator India - Calculate GST Online | SurelySend",
    description: "Calculate GST amounts and prices inclusive or exclusive of GST using applicable tax rates.",
    url: "https://surelysend.com/tools/gst-calculator",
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
