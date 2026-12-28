import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "JPG to PNG Converter Online | SurelySend",
  description: "Convert JPG images into PNG format using this free and easy online image conversion tool.",
  alternates: {
    canonical: "https://surelysend.com/tools/jpg-to-png-converter",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "JPG to PNG Converter Online | SurelySend",
    description: "Convert JPG images into PNG format using this free and easy online image conversion tool.",
    url: "https://surelysend.com/tools/jpg-to-png-converter",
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
    title: "JPG to PNG Converter Online | SurelySend",
    description: "Convert JPG images into PNG format using this free and easy online image conversion tool.",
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
