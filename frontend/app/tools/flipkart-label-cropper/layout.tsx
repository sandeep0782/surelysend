import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Flipkart Shipping Label Cropper Online | SurelySend",
  description: "Crop Flipkart shipping labels for convenient printing and ecommerce order fulfilment.",
  alternates: {
    canonical: "https://surelysend.com/tools/flipkart-label-cropper",
  },
  openGraph: {
    title: "Flipkart Shipping Label Cropper Online | SurelySend",
    description: "Crop Flipkart shipping labels for convenient printing and ecommerce order fulfilment.",
    url: "https://surelysend.com/tools/flipkart-label-cropper",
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
