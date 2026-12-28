import SurelySendFooter from "@/components/layout/SurelySendFooter";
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
    title: "Split PDF Online – Extract PDF Pages Free | SurelySend",
    description: "Split a PDF into individual pages, separate page ranges, or extract selected pages into one PDF. Free, private and processed directly in your browser.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

export default function PdfSplitPage() {
  return <><PdfSplitTool /><SurelySendFooter /></>;
}
