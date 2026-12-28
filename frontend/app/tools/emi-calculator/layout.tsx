import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "EMI Calculator India – Loan EMI, Schedule & Comparison | SurelySend",
  description: "Calculate loan EMI in INR, compare two loan offers, estimate prepayment savings and download a monthly amortisation schedule.",
  alternates: {
    canonical: "https://surelysend.com/tools/emi-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "EMI Calculator India – Loan EMI, Schedule & Comparison | SurelySend",
    description: "Calculate loan EMI in INR, compare two loan offers, estimate prepayment savings and download a monthly amortisation schedule.",
    url: "https://surelysend.com/tools/emi-calculator",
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
    title: "EMI Calculator India – Loan EMI, Schedule & Comparison | SurelySend",
    description: "Calculate loan EMI in INR, compare two loan offers, estimate prepayment savings and download a monthly amortisation schedule.",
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
