import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Ecommerce Marketplace Profit Calculator India | SurelySend",
  description: "Estimate marketplace profit after product costs, selling price, marketplace fees and other business expenses.",
  alternates: {
    canonical: "https://surelysend.com/tools/marketplace-profit-calculator",
  },
  openGraph: {
    title: "Ecommerce Marketplace Profit Calculator India | SurelySend",
    description: "Estimate marketplace profit after product costs, selling price, marketplace fees and other business expenses.",
    url: "https://surelysend.com/tools/marketplace-profit-calculator",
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
