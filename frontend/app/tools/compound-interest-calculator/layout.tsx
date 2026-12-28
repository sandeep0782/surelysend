import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Compound Interest Calculator India | SurelySend",
  description: "Calculate compound interest and estimated investment growth using principal amount, interest rate and investment duration.",
  alternates: {
    canonical: "https://surelysend.com/tools/compound-interest-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Compound Interest Calculator India | SurelySend",
    description: "Calculate compound interest and estimated investment growth using principal amount, interest rate and investment duration.",
    url: "https://surelysend.com/tools/compound-interest-calculator",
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
    title: "Compound Interest Calculator India | SurelySend",
    description: "Calculate compound interest and estimated investment growth using principal amount, interest rate and investment duration.",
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
