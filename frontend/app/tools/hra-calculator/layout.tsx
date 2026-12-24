import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "HRA Calculator India - House Rent Allowance | SurelySend",
  description: "Estimate eligible HRA exemption using salary, house rent allowance, rent paid and applicable conditions.",
  alternates: {
    canonical: "https://surelysend.com/tools/hra-calculator",
  },
  openGraph: {
    title: "HRA Calculator India - House Rent Allowance | SurelySend",
    description: "Estimate eligible HRA exemption using salary, house rent allowance, rent paid and applicable conditions.",
    url: "https://surelysend.com/tools/hra-calculator",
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
