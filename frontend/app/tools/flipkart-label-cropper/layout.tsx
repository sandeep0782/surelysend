import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Flipkart Shipping Label Cropper Online | SurelySend",
  description: "Crop Flipkart shipping labels for convenient printing and ecommerce order fulfilment.",
  alternates: {
    canonical: "https://surelysend.com/tools/flipkart-label-cropper",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Flipkart Shipping Label Cropper Online | SurelySend",
    description: "Crop Flipkart shipping labels for convenient printing and ecommerce order fulfilment.",
    url: "https://surelysend.com/tools/flipkart-label-cropper",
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
    title: "Flipkart Shipping Label Cropper Online | SurelySend",
    description: "Crop Flipkart shipping labels for convenient printing and ecommerce order fulfilment.",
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
  return children;
}
