import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Free Online Image Resizer | SurelySend",
  description: "Resize images online to your required pixel dimensions for websites, social media and product listings.",
  alternates: {
    canonical: "https://surelysend.com/tools/image-resizer",
  },
  openGraph: {
    title: "Free Online Image Resizer | SurelySend",
    description: "Resize images online to your required pixel dimensions for websites, social media and product listings.",
    url: "https://surelysend.com/tools/image-resizer",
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
