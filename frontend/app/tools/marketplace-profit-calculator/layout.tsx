import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Ecommerce Marketplace Profit Calculator India | SurelySend",
  description: "Estimate marketplace profit after product costs, selling price, marketplace fees and other business expenses.",
  alternates: {
    canonical: "https://surelysend.com/tools/marketplace-profit-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Ecommerce Marketplace Profit Calculator India | SurelySend",
    description: "Estimate marketplace profit after product costs, selling price, marketplace fees and other business expenses.",
    url: "https://surelysend.com/tools/marketplace-profit-calculator",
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
    title: "Ecommerce Marketplace Profit Calculator India | SurelySend",
    description: "Estimate marketplace profit after product costs, selling price, marketplace fees and other business expenses.",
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
