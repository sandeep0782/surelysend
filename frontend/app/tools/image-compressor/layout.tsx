import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free Online Image Compressor | SurelySend",
  description: "Compress images online to reduce file size for websites, ecommerce listings and everyday use.",
  alternates: {
    canonical: "https://surelysend.com/tools/image-compressor",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Free Online Image Compressor | SurelySend",
    description: "Compress images online to reduce file size for websites, ecommerce listings and everyday use.",
    url: "https://surelysend.com/tools/image-compressor",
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
    title: "Free Online Image Compressor | SurelySend",
    description: "Compress images online to reduce file size for websites, ecommerce listings and everyday use.",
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
