"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { mediaToolContent } from "@/lib/tool-seo-data";
import { ArrowDown, ArrowUp, Download, FilePlus2, FileText, GripVertical, Loader2, Merge, RotateCcw, ShieldCheck, Trash2, UploadCloud } from "lucide-react";

type PdfItem = { id: number; file: File; pages: number; error?: string };
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_TOTAL_BYTES = 150 * 1024 * 1024;
const bytesLabel = (n: number) => n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / (1024 * 1024)).toFixed(2)} MB`;

export default function PdfMergeToolPage() {
  const [items, setItems] = useState<PdfItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [outputName, setOutputName] = useState("merged-document");
  const [download, setDownload] = useState<{ url: string; name: string; size: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const downloadRef = useRef<string | null>(null);

  const clearDownload = useCallback(() => {
    if (downloadRef.current) URL.revokeObjectURL(downloadRef.current);
    downloadRef.current = null;
    setDownload(null);
  }, []);
  useEffect(() => () => { if (downloadRef.current) URL.revokeObjectURL(downloadRef.current); }, []);

  const addFiles = async (selected: FileList | File[]) => {
    if (busy || loading) return;
    const files = Array.from(selected);
    if (!files.length) return;
    setMessage("");
    clearDownload();
    const currentBytes = items.reduce((sum, item) => sum + item.file.size, 0);
    let pendingBytes = 0;
    const valid: File[] = [];
    const errors: string[] = [];
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") { errors.push(`${file.name}: only PDF files are supported.`); continue; }
      if (file.size > MAX_FILE_BYTES) { errors.push(`${file.name}: exceeds the 50 MB per-file limit.`); continue; }
      if (currentBytes + pendingBytes + file.size > MAX_TOTAL_BYTES) { errors.push(`${file.name}: exceeds the 150 MB total limit.`); continue; }
      pendingBytes += file.size;
      valid.push(file);
    }
    if (!valid.length) { setMessage(errors.join(" ")); return; }
    setLoading(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const loaded: PdfItem[] = [];
      for (const file of valid) {
        try {
          const bytes = await file.arrayBuffer();
          const doc = await PDFDocument.load(bytes);
          loaded.push({ id: ++counter.current, file, pages: doc.getPageCount() });
        } catch {
          errors.push(`${file.name}: could not read this PDF (it may be password-protected or damaged).`);
        }
      }
      setItems((old) => [...old, ...loaded]);
      if (errors.length) setMessage(errors.join(" "));
    } catch { setMessage("PDF processing library is unavailable. Install pdf-lib and try again."); }
    finally { setLoading(false); if (inputRef.current) inputRef.current.value = ""; }
  };

  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    clearDownload();
    setItems((old) => {
      const copy = [...old];
      [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
      return copy;
    });
  };
  const remove = (id: number) => { clearDownload(); setItems((old) => old.filter((x) => x.id !== id)); setMessage(""); };
  const reset = () => { clearDownload(); setItems([]); setMessage(""); setOutputName("merged-document"); if (inputRef.current) inputRef.current.value = ""; };

  const merge = async () => {
    if (items.length < 2 || busy || loading) return;
    clearDownload(); setMessage(""); setBusy(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const result = await PDFDocument.create();
      for (const item of items) {
        const source = await PDFDocument.load(await item.file.arrayBuffer());
        const pages = await result.copyPages(source, source.getPageIndices());
        for (const page of pages) result.addPage(page);
      }
      const bytes = await result.save();
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      downloadRef.current = url;
      const safeName = (outputName.trim().replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|]/g, "-") || "merged-document") + ".pdf";
      setDownload({ url, name: safeName, size: blob.size });
    } catch { setMessage("Could not merge these files. Check that the PDFs are valid and your browser has enough available memory."); }
    finally { setBusy(false); }
  };

  const pages = items.reduce((sum, item) => sum + item.pages, 0);
  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SurelySendHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"><Merge size={14} /> Free PDF Tool</div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Merge PDF Files Online</h1>
          <p className="mt-3 max-w-2xl text-slate-600">Combine multiple PDFs into one document. Add files, arrange their order, and download your merged PDF — directly in your browser.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="mb-4 text-lg font-bold">Upload PDF Files to Merge</h2>
          <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple className="hidden" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); }} />
          <div role="button" tabIndex={0} aria-label="Upload PDF files" onClick={() => inputRef.current?.click()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={(e) => { e.preventDefault(); setDragging(false); }} onDrop={(e) => { e.preventDefault(); setDragging(false); void addFiles(e.dataTransfer.files); }} className={`cursor-pointer rounded-xl border-2 border-dashed px-5 py-12 text-center transition ${dragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 bg-slate-50 hover:border-emerald-400 hover:bg-emerald-50/40"}`}>
            <UploadCloud className="mx-auto mb-3 text-emerald-600" size={38} />
            <p className="font-semibold">Drop PDF files here, or click to browse</p>
            <p className="mt-1 text-sm text-slate-500">Choose two or more PDFs • Max 50 MB per file • 150 MB total</p>
            <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"><FilePlus2 size={17} /> Select PDF Files</span>
          </div>

          {message && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
          {loading && <p className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Loader2 className="animate-spin" size={17} /> Reading PDF files…</p>}

          {items.length > 0 && (
            <section className="mt-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-bold">Your PDF Files</h2><p className="text-sm text-slate-500">{items.length} files · {pages} pages · {bytesLabel(totalBytes)}</p></div>
                <button type="button" onClick={reset} disabled={busy || loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"><RotateCcw size={15} /> Clear all</button>
              </div>
              <p className="mb-3 text-sm text-slate-500">Use the arrows to set the order in which your PDFs will be merged.</p>
              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={item.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:gap-4">
                    <GripVertical className="hidden shrink-0 text-slate-300 sm:block" size={18} aria-hidden="true" />
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><FileText size={20} /></div>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={item.file.name}>{index + 1}. {item.file.name}</p><p className="text-xs text-slate-500">{item.pages} {item.pages === 1 ? "page" : "pages"} · {bytesLabel(item.file.size)}</p></div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" aria-label={`Move ${item.file.name} up`} title="Move up" disabled={index === 0 || busy || loading} onClick={() => move(index, -1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowUp size={17} /></button>
                      <button type="button" aria-label={`Move ${item.file.name} down`} title="Move down" disabled={index === items.length - 1 || busy || loading} onClick={() => move(index, 1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowDown size={17} /></button>
                      <button type="button" aria-label={`Remove ${item.file.name}`} title="Remove file" disabled={busy || loading} onClick={() => remove(item.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-30"><Trash2 size={17} /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6">
                <label htmlFor="pdf-output-name" className="mb-2 block text-sm font-semibold">Output filename</label>
                <div className="flex max-w-md items-center overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-emerald-500">
                  <input id="pdf-output-name" value={outputName} onChange={(e) => { setOutputName(e.target.value); clearDownload(); }} maxLength={120} className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" placeholder="merged-document" />
                  <span className="border-l border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">.pdf</span>
                </div>
              </div>
              <button type="button" onClick={() => void merge()} disabled={items.length < 2 || busy || loading} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                {busy ? <><Loader2 size={19} className="animate-spin" /> Merging PDFs…</> : <><Merge size={19} /> Merge {items.length} PDFs</>}
              </button>
              {items.length === 1 && <p className="mt-2 text-sm text-amber-700">Add at least one more PDF to merge.</p>}
              {download && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div><p className="font-semibold text-emerald-900">Your merged PDF is ready!</p><p className="text-sm text-emerald-800">{download.name} · {bytesLabel(download.size)} · {pages} pages</p></div>
                  <a href={download.url} download={download.name} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"><Download size={17} /> Download PDF</a>
                </div>
              )}
            </section>
          )}
        </div>
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600"><ShieldCheck size={21} className="shrink-0 text-emerald-600" /><p><strong className="text-slate-800">Private, browser-based processing.</strong> Your files are merged on your device and are not uploaded to SurelySend. Password-protected or damaged PDFs may not be supported. Very large documents may exceed browser memory limits.</p></div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="PDF Merge" data={mediaToolContent["pdf-merge"]} />
      </div>
    </main>
  );
}
