import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "HSN and SAC Code Finder India | SurelySend",
  description: "Search HSN and SAC codes for goods and services to help with GST classification and invoicing.",
  alternates: {
    canonical: "https://surelysend.com/tools/hsn-sac-finder",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "HSN and SAC Code Finder India | SurelySend",
    description: "Search HSN and SAC codes for goods and services to help with GST classification and invoicing.",
    url: "https://surelysend.com/tools/hsn-sac-finder",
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
    title: "HSN and SAC Code Finder India | SurelySend",
    description: "Search HSN and SAC codes for goods and services to help with GST classification and invoicing.",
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
