
import type { Metadata } from "next";
import ToolsDirectory from "@/components/tools/ToolsDirectory";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://surelysend.com/tools",
  },
  openGraph: {
    title: "Free Online Calculators & Tools | SurelySend",
    description:
      "Explore free business, finance, GST, ecommerce, PDF and image tools.",
    url: "https://surelysend.com/tools",
    siteName: "SurelySend",
    type: "website",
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
};

export default function ToolsPage() {
  return <ToolsDirectory />;
}
