import SurelySendFooter from "@/components/layout/SurelySendFooter";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reverse GST Calculator India | SurelySend",
  description: "Calculate the original taxable amount and GST component from a GST-inclusive selling price.",
  alternates: {
    canonical: "https://surelysend.com/tools/reverse-gst",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Reverse GST Calculator India | SurelySend",
    description: "Calculate the original taxable amount and GST component from a GST-inclusive selling price.",
    url: "https://surelysend.com/tools/reverse-gst",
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
    title: "Reverse GST Calculator India | SurelySend",
    description: "Calculate the original taxable amount and GST component from a GST-inclusive selling price.",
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
