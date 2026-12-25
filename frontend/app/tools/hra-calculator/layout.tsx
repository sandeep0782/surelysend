import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "HRA Calculator India - House Rent Allowance | SurelySend",
  description: "Estimate eligible HRA exemption using salary, house rent allowance, rent paid and applicable conditions.",
  alternates: {
    canonical: "https://surelysend.com/tools/hra-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "HRA Calculator India - House Rent Allowance | SurelySend",
    description: "Estimate eligible HRA exemption using salary, house rent allowance, rent paid and applicable conditions.",
    url: "https://surelysend.com/tools/hra-calculator",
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
    title: "HRA Calculator India - House Rent Allowance | SurelySend",
    description: "Estimate eligible HRA exemption using salary, house rent allowance, rent paid and applicable conditions.",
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
