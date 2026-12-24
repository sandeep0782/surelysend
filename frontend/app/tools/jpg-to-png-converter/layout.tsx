import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "JPG to PNG Converter Online | SurelySend",
  description: "Convert JPG images into PNG format using this free and easy online image conversion tool.",
  alternates: {
    canonical: "https://surelysend.com/tools/jpg-to-png-converter",
  },
  openGraph: {
    title: "JPG to PNG Converter Online | SurelySend",
    description: "Convert JPG images into PNG format using this free and easy online image conversion tool.",
    url: "https://surelysend.com/tools/jpg-to-png-converter",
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
