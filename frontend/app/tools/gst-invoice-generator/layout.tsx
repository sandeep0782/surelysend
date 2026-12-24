import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free GST Invoice Generator India | SurelySend",
  description: "Create GST invoices online with business details, customer information, product values and GST calculations.",
  alternates: {
    canonical: "https://surelysend.com/tools/gst-invoice-generator",
  },
  openGraph: {
    title: "Free GST Invoice Generator India | SurelySend",
    description: "Create GST invoices online with business details, customer information, product values and GST calculations.",
    url: "https://surelysend.com/tools/gst-invoice-generator",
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
