import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

const title =
  "Flipkart Label Cropper – Free 4x6 Thermal Label PDF | SurelySend";
const description =
  "Free Flipkart label cropper. Turn label + invoice PDFs into 4x6 thermal labels in your browser. No sign-up, no upload, bulk files supported.";
const url = "https://surelysend.com/tools/flipkart-label-cropper";
const image = "https://surelysend.com/surelysend-social.png";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  robots: { index: true, follow: true },
  openGraph: {
    title,
    description,
    url,
    siteName: "SurelySend",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: image,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "SurelySend logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [{ url: image, alt: "SurelySend logo" }],
  },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Flipkart Label Cropper",
  url,
  description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
};

export default function ToolLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      {children}<SurelySendFooter />
    </>
  );
}
