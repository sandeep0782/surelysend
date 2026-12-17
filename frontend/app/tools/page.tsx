
import type { Metadata } from "next";
import ToolsDirectory from "@/components/tools/ToolsDirectory";

export const metadata: Metadata = {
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
