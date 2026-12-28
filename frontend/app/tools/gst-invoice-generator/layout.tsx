import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free GST Invoice Generator India | SurelySend",
  description: "Create GST invoices online with business details, customer information, product values and GST calculations.",
  alternates: {
    canonical: "https://surelysend.com/tools/gst-invoice-generator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Free GST Invoice Generator India | SurelySend",
    description: "Create GST invoices online with business details, customer information, product values and GST calculations.",
    url: "https://surelysend.com/tools/gst-invoice-generator",
    siteName: "SurelySend",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "SurelySend logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free GST Invoice Generator India | SurelySend",
    description: "Create GST invoices online with business details, customer information, product values and GST calculations.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

export default function ToolLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}<SurelySendFooter /></>;
}
