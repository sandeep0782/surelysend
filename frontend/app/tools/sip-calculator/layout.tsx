import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SIP Calculator India – Step-up SIP & Goal Planner | SurelySend",
  description: "Estimate monthly SIP growth, compare step-up investments, plan an inflation-adjusted goal and download monthly projections in INR.",
  alternates: {
    canonical: "https://surelysend.com/tools/sip-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "SIP Calculator India – Step-up SIP & Goal Planner | SurelySend",
    description: "Estimate monthly SIP growth, compare step-up investments, plan an inflation-adjusted goal and download monthly projections in INR.",
    url: "https://surelysend.com/tools/sip-calculator",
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
    title: "SIP Calculator India – Step-up SIP & Goal Planner | SurelySend",
    description: "Estimate monthly SIP growth, compare step-up investments, plan an inflation-adjusted goal and download monthly projections in INR.",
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
  return children;
}
