import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "FD Calculator - Fixed Deposit Calculator India | SurelySend",
  description: "Estimate fixed deposit maturity value and interest earnings using deposit amount, interest rate and tenure.",
  alternates: {
    canonical: "https://surelysend.com/tools/fd-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "FD Calculator - Fixed Deposit Calculator India | SurelySend",
    description: "Estimate fixed deposit maturity value and interest earnings using deposit amount, interest rate and tenure.",
    url: "https://surelysend.com/tools/fd-calculator",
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
    title: "FD Calculator - Fixed Deposit Calculator India | SurelySend",
    description: "Estimate fixed deposit maturity value and interest earnings using deposit amount, interest rate and tenure.",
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
