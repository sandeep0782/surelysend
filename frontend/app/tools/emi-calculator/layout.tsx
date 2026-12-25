import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "EMI Calculator India - Calculate Loan EMI | SurelySend",
  description: "Calculate estimated monthly loan EMI using loan amount, interest rate and repayment tenure.",
  alternates: {
    canonical: "https://surelysend.com/tools/emi-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "EMI Calculator India - Calculate Loan EMI | SurelySend",
    description: "Calculate estimated monthly loan EMI using loan amount, interest rate and repayment tenure.",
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
    title: "EMI Calculator India - Calculate Loan EMI | SurelySend",
    description: "Calculate estimated monthly loan EMI using loan amount, interest rate and repayment tenure.",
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
