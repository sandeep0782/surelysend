"use client";
import { useEffect, useRef, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { mediaToolContent } from "@/lib/tool-seo-data";
import { UploadCloud, Download, Scissors, Loader2 } from "lucide-react";

export default function FlipkartLabelCropper() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; count: number } | null>(
    null,
  );
  const urlRef = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const clear = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setResult(null);
  };
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );
  function select(list: FileList) {
    if (busy) return;
    clear();
    setError("");
    setFiles([]);
    const chosen = Array.from(list);
    if (
      chosen.some((f) => !f.name.toLowerCase().endsWith(".pdf")) ||
      chosen.reduce((n, f) => n + f.size, 0) > 100 * 1024 * 1024
    ) {
      setError("Select PDF files totalling no more than 100 MB.");
      return;
    }
    setFiles(chosen);
  }
  async function crop() {
    if (busy || !files.length) return;
    setBusy(true);
    setError("");
    clear();
    try {
      const { PDFDocument } = await import("pdf-lib");
      const output = await PDFDocument.create();
      let count = 0;
      for (const file of files) {
        const doc = await PDFDocument.load(await file.arrayBuffer());
        const pages = doc.getPages();
        for (const [index, p] of pages.entries()) {
          const { width, height } = p.getSize();
          const box = p.getCropBox();
          const media = p.getMediaBox();
          if (
            Math.abs(width - 595) > 1 ||
            Math.abs(height - 842) > 1 ||
            p.getRotation().angle !== 0 ||
            box.x !== 0 ||
            box.y !== 0 ||
            media.x !== 0 ||
            media.y !== 0 ||
            Math.abs(box.width - width) > 0.1 ||
            Math.abs(box.height - height) > 0.1
          )
            throw new Error(
              `${file.name}, page ${index + 1}: unsupported page layout. Use the original Flipkart A4 label and invoice PDF.`,
            );
          if (++count > 500) throw new Error("Maximum 500 pages per batch.");
        }
        // Measured original label border: x 190.5–404.25, top 28.5–381 pt.
        // PDF coordinates start at bottom left. Include a small safety margin.
        const bounds = pages.map((p) => ({
          left: 188,
          bottom: p.getHeight() - 383,
          right: 407,
          top: p.getHeight() - 26,
        }));
        // Embed all pages of one file together so shared fonts and images are copied once.
        const labels = await output.embedPages(pages, bounds);
        for (const label of labels) {
          const target = output.addPage([288, 432]);
          const scale = Math.min(280 / label.width, 424 / label.height);
          const w = label.width * scale,
            h = label.height * scale;
          target.drawPage(label, {
            x: (288 - w) / 2,
            y: (432 - h) / 2,
            width: w,
            height: h,
          });
        }
      }
      if (!count) throw new Error("No pages found.");
      const bytes = await output.save();
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      );
      urlRef.current = url;
      setResult({ url, count });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to process PDF.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SurelySendHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <p className="mb-3 text-sm font-semibold text-emerald-700">
          Free Ecommerce Tool
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">
          Flipkart Label Cropper – 4 × 6 inch
        </h1>
        <p className="mt-3 text-slate-600">
          Crop shipping labels from Flipkart invoice PDFs for thermal printing.
          No uploads to our server.
        </p>
        <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">
          <input
            ref={input}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            disabled={busy}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) select(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              select(e.dataTransfer.files);
            }}
            className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-10 hover:border-emerald-500 disabled:opacity-50"
          >
            <UploadCloud className="mx-auto mb-3 text-emerald-600" size={36} />
            <strong>Drop Flipkart PDFs here or click to browse</strong>
            <p className="mt-2 text-sm text-slate-500">
              Multiple files · 100 MB total · 500 pages maximum
            </p>
          </button>
          {files.length > 0 && (
            <div className="mt-4 space-y-1 text-sm">
              {files.map((f, i) => (
                <p key={i}>{f.name}</p>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            disabled={busy || !files.length}
            onClick={() => void crop()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <Scissors size={18} />
            )}{" "}
            {busy ? "Cropping…" : "Crop shipping labels"}
          </button>
          {result && (
            <div className="mt-6 space-y-4">
              <p className="font-semibold">
                {result.count} labels ready. Review every page before printing.
              </p>
              <a
                href={result.url}
                download="flipkart-labels-4x6.pdf"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-white"
              >
                <Download size={18} /> Download 4 × 6 PDF
              </a>
              <iframe
                title="Cropped labels preview"
                src={result.url}
                className="h-[600px] w-full rounded-lg border"
              />
            </div>
          )}
        </section>
        <section className="mt-6 rounded-xl border bg-white p-5 text-sm text-slate-600">
          <h2 className="mb-2 font-bold text-slate-900">
            Printing instructions
          </h2>
          <p>
            Select 4 × 6 inch paper, portrait orientation and actual size
            (100%). This tool is designed for the original Flipkart A4 label and
            invoice layout. Other A4 layouts may crop incorrectly; always
            inspect the preview and test barcode scanning. The output visually
            excludes invoices, but embedded PDF content may retain hidden source
            data; do not treat it as a redacted PDF.
          </p>
        </section>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent
          pageName="Flipkart Label Cropper"
          data={mediaToolContent["flipkart-label-cropper"]}
        />
      </div>
    </main>
  );
}
