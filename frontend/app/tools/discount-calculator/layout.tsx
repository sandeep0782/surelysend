import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Discount Calculator - Calculate Sale Price | SurelySend",
  description: "Calculate discount amounts, final selling prices and savings using original prices and discount percentages.",
  alternates: {
    canonical: "https://surelysend.com/tools/discount-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Discount Calculator - Calculate Sale Price | SurelySend",
    description: "Calculate discount amounts, final selling prices and savings using original prices and discount percentages.",
    url: "https://surelysend.com/tools/discount-calculator",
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
    title: "Discount Calculator - Calculate Sale Price | SurelySend",
    description: "Calculate discount amounts, final selling prices and savings using original prices and discount percentages.",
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
