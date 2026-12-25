import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SIP Calculator India - Mutual Fund SIP Returns | SurelySend",
  description: "Estimate potential SIP investment growth using monthly contribution, investment period and expected annual return.",
  alternates: {
    canonical: "https://surelysend.com/tools/sip-calculator",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "SIP Calculator India - Mutual Fund SIP Returns | SurelySend",
    description: "Estimate potential SIP investment growth using monthly contribution, investment period and expected annual return.",
    url: "https://surelysend.com/tools/sip-calculator",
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
    title: "SIP Calculator India - Mutual Fund SIP Returns | SurelySend",
    description: "Estimate potential SIP investment growth using monthly contribution, investment period and expected annual return.",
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
