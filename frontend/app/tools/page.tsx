
import type { Metadata } from "next";
import ToolsDirectory from "@/components/tools/ToolsDirectory";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://surelysend.com/tools",
  },
  title: "Free Online Calculators & Tools | SurelySend Tools",
  description:
    "Explore free online GST, business, ecommerce, finance, image and everyday calculators. Simple and useful tools for India.",
  keywords: [
    "free online tools",
    "online calculators India",
    "GST calculator",
    "profit margin calculator",
    "EMI calculator",
    "ecommerce profit calculator",
    "percentage calculator",
  ],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Free Online Calculators & Tools | SurelySend",
    description: "Explore free business, finance, GST, ecommerce, PDF and image tools.",
    url: "https://surelysend.com/tools",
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
    title: "Free Online Calculators & Tools | SurelySend",
    description: "Explore free business, finance, GST, ecommerce, PDF and image tools.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

export default function ToolsPage() {
  return <ToolsDirectory />;
}
