import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Age Calculator - Calculate Age Online | SurelySend",
  description: "Calculate your exact age in years, months and days using your date of birth with this free online age calculator.",
  alternates: {
    canonical: "https://surelysend.com/tools/age-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Age Calculator - Calculate Age Online | SurelySend",
    description: "Calculate your exact age in years, months and days using your date of birth with this free online age calculator.",
    url: "https://surelysend.com/tools/age-calculator",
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
    title: "Age Calculator - Calculate Age Online | SurelySend",
    description: "Calculate your exact age in years, months and days using your date of birth with this free online age calculator.",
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
