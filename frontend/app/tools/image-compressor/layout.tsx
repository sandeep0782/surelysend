import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free Online Image Compressor | SurelySend",
  description: "Compress images online to reduce file size for websites, ecommerce listings and everyday use.",
  alternates: {
    canonical: "https://surelysend.com/tools/image-compressor",
  },
  openGraph: {
    title: "Free Online Image Compressor | SurelySend",
    description: "Compress images online to reduce file size for websites, ecommerce listings and everyday use.",
    url: "https://surelysend.com/tools/image-compressor",
    siteName: "SurelySend",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ToolLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
