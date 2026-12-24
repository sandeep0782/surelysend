import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "HSN and SAC Code Finder India | SurelySend",
  description: "Search HSN and SAC codes for goods and services to help with GST classification and invoicing.",
  alternates: {
    canonical: "https://surelysend.com/tools/hsn-sac-finder",
  },
  openGraph: {
    title: "HSN and SAC Code Finder India | SurelySend",
    description: "Search HSN and SAC codes for goods and services to help with GST classification and invoicing.",
    url: "https://surelysend.com/tools/hsn-sac-finder",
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
