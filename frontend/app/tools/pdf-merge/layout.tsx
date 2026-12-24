import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Merge PDF Online - Free PDF Merger | SurelySend",
  description: "Combine multiple PDF files into a single document using this free online PDF merge tool.",
  alternates: {
    canonical: "https://surelysend.com/tools/pdf-merge",
  },
  openGraph: {
    title: "Merge PDF Online - Free PDF Merger | SurelySend",
    description: "Combine multiple PDF files into a single document using this free online PDF merge tool.",
    url: "https://surelysend.com/tools/pdf-merge",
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
