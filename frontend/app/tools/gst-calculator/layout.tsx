import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "GST Calculator India - Calculate GST Online | SurelySend",
  description: "Calculate GST amounts and prices inclusive or exclusive of GST using applicable tax rates.",
  alternates: {
    canonical: "https://surelysend.com/tools/gst-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "GST Calculator India - Calculate GST Online | SurelySend",
    description: "Calculate GST amounts and prices inclusive or exclusive of GST using applicable tax rates.",
    url: "https://surelysend.com/tools/gst-calculator",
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
    title: "GST Calculator India - Calculate GST Online | SurelySend",
    description: "Calculate GST amounts and prices inclusive or exclusive of GST using applicable tax rates.",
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
