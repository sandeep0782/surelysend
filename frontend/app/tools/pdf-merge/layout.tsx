import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Merge PDF Online - Free PDF Merger | SurelySend",
  description: "Combine multiple PDF files into a single document using this free online PDF merge tool.",
  alternates: {
    canonical: "https://surelysend.com/tools/pdf-merge",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Merge PDF Online - Free PDF Merger | SurelySend",
    description: "Combine multiple PDF files into a single document using this free online PDF merge tool.",
    url: "https://surelysend.com/tools/pdf-merge",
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
    title: "Merge PDF Online - Free PDF Merger | SurelySend",
    description: "Combine multiple PDF files into a single document using this free online PDF merge tool.",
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
