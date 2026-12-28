import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Markup Calculator - Calculate Selling Price | SurelySend",
  description: "Calculate markup percentage and selling price using product cost to support business pricing decisions.",
  alternates: {
    canonical: "https://surelysend.com/tools/markup-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Markup Calculator - Calculate Selling Price | SurelySend",
    description: "Calculate markup percentage and selling price using product cost to support business pricing decisions.",
    url: "https://surelysend.com/tools/markup-calculator",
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
    title: "Markup Calculator - Calculate Selling Price | SurelySend",
    description: "Calculate markup percentage and selling price using product cost to support business pricing decisions.",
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
