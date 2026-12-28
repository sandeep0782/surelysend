import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "CTC to In-Hand Salary Calculator India | SurelySend",
  description: "Estimate your monthly take-home salary from annual CTC using salary components and applicable deductions.",
  alternates: {
    canonical: "https://surelysend.com/tools/ctc-to-inhand-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "CTC to In-Hand Salary Calculator India | SurelySend",
    description: "Estimate your monthly take-home salary from annual CTC using salary components and applicable deductions.",
    url: "https://surelysend.com/tools/ctc-to-inhand-calculator",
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
    title: "CTC to In-Hand Salary Calculator India | SurelySend",
    description: "Estimate your monthly take-home salary from annual CTC using salary components and applicable deductions.",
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
