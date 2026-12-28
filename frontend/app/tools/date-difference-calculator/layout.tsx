import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Date Difference Calculator Online | SurelySend",
  description: "Calculate the difference between two dates in days, months and years with this free online date calculator.",
  alternates: {
    canonical: "https://surelysend.com/tools/date-difference-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Date Difference Calculator Online | SurelySend",
    description: "Calculate the difference between two dates in days, months and years with this free online date calculator.",
    url: "https://surelysend.com/tools/date-difference-calculator",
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
    title: "Date Difference Calculator Online | SurelySend",
    description: "Calculate the difference between two dates in days, months and years with this free online date calculator.",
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
