import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SIP Calculator India - Mutual Fund SIP Returns | SurelySend",
  description: "Estimate potential SIP investment growth using monthly contribution, investment period and expected annual return.",
  alternates: {
    canonical: "https://surelysend.com/tools/sip-calculator",
  },
  openGraph: {
    title: "SIP Calculator India - Mutual Fund SIP Returns | SurelySend",
    description: "Estimate potential SIP investment growth using monthly contribution, investment period and expected annual return.",
    url: "https://surelysend.com/tools/sip-calculator",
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
