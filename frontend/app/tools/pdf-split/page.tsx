import type { Metadata } from "next";
import PdfSplitTool from "./pdf-split-tool";

export const metadata: Metadata = {
  title: "Split PDF Online – Extract PDF Pages Free | SurelySend",
  description: "Split a PDF into individual pages, separate page ranges, or extract selected pages into one PDF. Free, private and processed directly in your browser.",
  alternates: { canonical: "https://surelysend.com/tools/pdf-split" },
};

export default function PdfSplitPage() {
  return <PdfSplitTool />;
}
