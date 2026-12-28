import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "HRA Calculator India – 2026 Rules & Earlier HRA Exemption | SurelySend",
  description: "Estimate HRA exemption from basic salary, eligible DA, rent, tax regime and the 2026 eight-city or earlier four-city rule.",
  alternates: {
    canonical: "https://surelysend.com/tools/hra-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "HRA Calculator India – 2026 Rules & Earlier HRA Exemption | SurelySend",
    description: "Estimate HRA exemption from basic salary, eligible DA, rent, tax regime and the 2026 eight-city or earlier four-city rule.",
    url: "https://surelysend.com/tools/hra-calculator",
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
    title: "HRA Calculator India – 2026 Rules & Earlier HRA Exemption | SurelySend",
    description: "Estimate HRA exemption from basic salary, eligible DA, rent, tax regime and the 2026 eight-city or earlier four-city rule.",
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
