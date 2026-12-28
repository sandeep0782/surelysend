import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Percentage Calculator Online | SurelySend",
  description: "Calculate percentages, percentage increases, decreases and everyday percentage calculations online.",
  alternates: {
    canonical: "https://surelysend.com/tools/percentage-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Percentage Calculator Online | SurelySend",
    description: "Calculate percentages, percentage increases, decreases and everyday percentage calculations online.",
    url: "https://surelysend.com/tools/percentage-calculator",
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
    title: "Percentage Calculator Online | SurelySend",
    description: "Calculate percentages, percentage increases, decreases and everyday percentage calculations online.",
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
