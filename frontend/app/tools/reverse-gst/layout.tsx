import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reverse GST Calculator India | SurelySend",
  description: "Calculate the original taxable amount and GST component from a GST-inclusive selling price.",
  alternates: {
    canonical: "https://surelysend.com/tools/reverse-gst",
  },
  openGraph: {
    title: "Reverse GST Calculator India | SurelySend",
    description: "Calculate the original taxable amount and GST component from a GST-inclusive selling price.",
    url: "https://surelysend.com/tools/reverse-gst",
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
