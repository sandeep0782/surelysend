import type { Metadata } from "next";
import PdfSplitTool from "./pdf-split-tool";

export const metadata: Metadata = {
  title: "Split PDF Online – Extract PDF Pages Free | SurelySend",
  description: "Split a PDF into individual pages, separate page ranges, or extract selected pages into one PDF. Free, private and processed directly in your browser.",
  alternates: { canonical: "https://surelysend.com/tools/pdf-split" },
  openGraph: {
    title: "Split PDF Online – Extract PDF Pages Free | SurelySend",
    description: "Split a PDF into individual pages, separate page ranges, or extract selected pages into one PDF. Free, private and processed directly in your browser.",
    url: "https://surelysend.com/tools/pdf-split",
    siteName: "SurelySend",
    type: "website",
    images: [
      {
        url: "https://surelysend.com/SurelySend_logo.png",
        alt: "SurelySend",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Split PDF Online – Extract PDF Pages Free | SurelySend",
    description: "Split a PDF into individual pages, separate page ranges, or extract selected pages into one PDF. Free, private and processed directly in your browser.",
    images: ["https://surelysend.com/SurelySend_logo.png"],
  },
};

export default function PdfSplitPage() {
  return <PdfSplitTool />;
}
