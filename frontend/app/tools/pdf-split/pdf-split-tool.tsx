"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { finalToolContent } from "@/lib/tool-seo-data";
import {
  Archive, Download, FileText, Loader2, RotateCcw, Scissors, ShieldCheck, UploadCloud,
} from "lucide-react";
import {
  bytesLabel, createSplitFiles, MAX_FILE_BYTES, MAX_PAGES, planSplit, safeBaseName,
  type SplitFile, type SplitMode,
} from "./pdf-split-utils";

type SelectedPdf = { file: File; pages: number };
type Busy = "loading" | "splitting" | "zip" | null;
const MODES: { id: SplitMode; name: string; description: string }[] = [
  { id: "all", name: "Split every page", description: "Create one PDF for each page." },
  { id: "ranges", name: "Split by page ranges", description: "Create separate PDFs for the ranges you enter." },
  { id: "extract", name: "Extract selected pages", description: "Combine selected pages into one PDF, in your chosen order." },
];

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function PdfSplitTool() {
  const [selected, setSelected] = useState<SelectedPdf | null>(null);
  const [mode, setMode] = useState<SplitMode>("all");
  const [selection, setSelection] = useState("");
  const [name, setName] = useState("");
  const [results, setResults] = useState<SplitFile[]>([]);
  const [busy, setBusy] = useState<Busy>(null);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const plan = useMemo(() => {
    if (!selected) return { groups: null, error: "" };
    try {
      return { groups: planSplit(mode, selection, selected.pages), error: "" };
    } catch (error) {
      return { groups: null, error: error instanceof Error ? error.message : "Invalid page selection." };
    }
  }, [selected, mode, selection]);

  const begin = (operation: Exclude<Busy, null>) => {
    if (locked.current) return false;
    locked.current = true;
    setBusy(operation);
    setMessage("");
    setProgress("");
    return true;
  };
  const finish = () => {
    locked.current = false;
    if (mounted.current) { setBusy(null); setProgress(""); }
  };
  const clearResults = () => { setResults([]); setMessage(""); };

  async function loadFile(files: FileList | File[]) {
    if (locked.current || !files.length) return;
    if (files.length !== 1) { setMessage("Choose one PDF at a time."); return; }
    const file = files[0];
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setMessage("Choose a PDF file."); return;
    }
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      setMessage("Choose a non-empty PDF no larger than 50 MB."); return;
    }
    if (!begin("loading")) return;
    setSelected(null);
    setResults([]);
    setMode("all");
    setSelection("");
    setName("");
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const count = doc.getPageCount();
      if (count < 1 || count > MAX_PAGES) {
        setMessage(`Choose a PDF with 1–${MAX_PAGES} pages.`); return;
      }
      if (mounted.current) {
        setSelected({ file, pages: count });
        setName(safeBaseName(file.name));
      }
    } catch {
      setMessage("This PDF could not be read. It may be damaged or password-protected.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      finish();
    }
  }

  function reset() {
    if (locked.current) return;
    setSelected(null); setMode("all"); setSelection(""); setName(""); clearResults();
    if (inputRef.current) inputRef.current.value = "";
  }

  async function split() {
    if (!selected || !plan.groups || !begin("splitting")) return;
    setResults([]);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const source = await PDFDocument.load(await selected.file.arrayBuffer());
      const files = await createSplitFiles(source, mode, plan.groups, name, (done, total) => {
        if (mounted.current) setProgress(`Created ${done} of ${total} PDFs`);
      });
      if (mounted.current) setResults(files);
    } catch (error) {
      if (mounted.current) setMessage(error instanceof Error && error.message.includes("150 MB")
        ? error.message : "Could not split this PDF. Check the file and try a smaller page selection.");
    } finally { finish(); }
  }

  async function downloadZip() {
    if (!results.length || !begin("zip")) return;
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const file of results) zip.file(file.name, await file.blob.arrayBuffer());
      const blob = await zip.generateAsync({ type: "blob", compression: "STORE" }, ({ percent }) => {
        if (mounted.current) setProgress(`Preparing ZIP: ${Math.round(percent)}%`);
      });
      if (mounted.current) saveBlob(blob, `${safeBaseName(name)}-split.zip`);
    } catch {
      if (mounted.current) setMessage("Could not create the ZIP. You can still download each PDF individually.");
    } finally { finish(); }
  }

  const totalOutputBytes = results.reduce((sum, file) => sum + file.blob.size, 0);
  const buttonClass = "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
  const primaryClass = "inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SurelySendHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-slate-500">
          <Link href="/tools" className="hover:text-emerald-700">Free tools</Link>
          <span aria-hidden="true">/</span><span className="text-slate-700">PDF Split</span>
        </nav>
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Split PDF Online</h1>
          <p className="mt-3 max-w-2xl text-slate-600">Separate a PDF into individual pages, split it into page ranges, or extract selected pages into a new document.</p>
        </div>
        <section aria-label="PDF split tool" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <input ref={inputRef} type="file" accept=".pdf,application/pdf" disabled={!!busy} className="hidden"
            onChange={(e) => { const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; void loadFile(files); }} />
          {!selected ? (
            <button type="button" disabled={!!busy} onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); if (!locked.current) setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); void loadFile(e.dataTransfer.files); }}
              className={`w-full rounded-xl border-2 border-dashed px-5 py-12 text-center transition disabled:cursor-wait ${dragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 bg-slate-50 hover:border-emerald-400 hover:bg-emerald-50/40"}`}>
              {busy === "loading" ? <Loader2 className="mx-auto mb-4 animate-spin text-emerald-600" size={38} /> : <UploadCloud className="mx-auto mb-4 text-emerald-600" size={38} />}
              <span className="block font-semibold">{busy === "loading" ? "Reading PDF…" : "Drop a PDF here, or click to browse"}</span>
              <span className="mt-1 block text-sm text-slate-500">One PDF · Up to 50 MB · Up to 500 pages</span>
              {busy !== "loading" && <span className="mt-5 inline-flex rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">Select PDF</span>}
            </button>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><FileText size={23} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold" title={selected.file.name}>{selected.file.name}</p>
                  <p className="text-sm text-slate-500">{selected.pages} {selected.pages === 1 ? "page" : "pages"} · {bytesLabel(selected.file.size)}</p>
                </div>
                <button type="button" disabled={!!busy} onClick={() => inputRef.current?.click()} className={buttonClass}>Change PDF</button>
                <button type="button" disabled={!!busy} onClick={reset} className={buttonClass}><RotateCcw size={15} /> Reset</button>
              </div>
              <fieldset className="mt-7" disabled={!!busy}>
                <legend className="mb-3 text-lg font-bold">How would you like to split your PDF?</legend>
                <div className="grid gap-3 md:grid-cols-3">
                  {MODES.map((option) => (
                    <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${mode === option.id ? "border-emerald-600 bg-emerald-50" : "border-slate-200 hover:border-emerald-300"}`}>
                      <input type="radio" name="split-mode" value={option.id} checked={mode === option.id}
                        onChange={() => { setMode(option.id); setSelection(""); clearResults(); }}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600" />
                      <span><span className="block text-sm font-semibold">{option.name}</span><span className="mt-1 block text-sm text-slate-600">{option.description}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {mode !== "all" && (
                <div className="mt-6">
                  <label htmlFor="page-selection" className="mb-2 block text-sm font-semibold">Pages or page ranges</label>
                  <input id="page-selection" value={selection} onChange={(e) => { setSelection(e.target.value); clearResults(); }} disabled={!!busy}
                    aria-describedby="page-selection-help" aria-invalid={!!selection.trim() && !!plan.error} maxLength={5000}
                    placeholder={selected.pages >= 9 ? "e.g. 1-3, 5, 7-9" : selected.pages >= 3 ? "e.g. 1-2, 3" : selected.pages === 2 ? "e.g. 1, 2" : "1"} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50" />
                  <p id="page-selection-help" className="mt-2 text-sm text-slate-500">Enter numbers from 1 to {selected.pages}, separated by commas. {mode === "ranges" ? "Each range becomes its own PDF." : "Pages will appear in the order entered."} Do not overlap ranges.</p>
                  {selection.trim() && plan.error && <p role="alert" className="mt-2 text-sm text-rose-700">{plan.error}</p>}
                </div>
              )}
              <div className="mt-6">
                <label htmlFor="split-name" className="mb-2 block text-sm font-semibold">Output filename prefix</label>
                <input id="split-name" disabled={!!busy} value={name} maxLength={100} onChange={(e) => { setName(e.target.value); clearResults(); }}
                  className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50" placeholder="document" />
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void split()} disabled={!!busy || !plan.groups} className={primaryClass}>
                  {busy === "splitting" ? <><Loader2 className="animate-spin" size={19} /> Splitting…</> : <><Scissors size={19} /> {mode === "extract" ? "Extract pages" : "Split PDF"}</>}
                </button>
                {plan.groups && <span className="text-sm text-slate-500">{plan.groups.length} output {plan.groups.length === 1 ? "PDF" : "PDFs"}</span>}
              </div>
              {progress && <p role="status" aria-live="polite" className="mt-3 text-sm text-slate-600">{progress}</p>}
            </>
          )}
          {message && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
          {results.length > 0 && (
            <section className="mt-7 border-t border-slate-200 pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-emerald-800">Your PDFs are ready!</h2>
                  <p className="mt-1 text-sm text-slate-500">{results.length} {results.length === 1 ? "file" : "files"} · {bytesLabel(totalOutputBytes)}</p>
                </div>
                {results.length > 1 && <button type="button" disabled={!!busy} onClick={() => void downloadZip()} className={primaryClass}>
                  {busy === "zip" ? <Loader2 size={18} className="animate-spin" /> : <Archive size={18} />}
                  {busy === "zip" ? "Preparing ZIP…" : "Download all as ZIP"}
                </button>}
              </div>
              <ul className="max-h-[32rem] space-y-2 overflow-y-auto">
                {results.map((file) => (
                  <li key={file.name} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <FileText size={21} className="shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p>
                      <p className="text-xs text-slate-500">{file.pages.length} {file.pages.length === 1 ? "page" : "pages"} · {bytesLabel(file.blob.size)}</p>
                    </div>
                    <button type="button" disabled={!!busy} onClick={() => saveBlob(file.blob, file.name)} aria-label={`Download ${file.name}`} className={buttonClass}><Download size={17} /><span className="hidden sm:inline">Download</span></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <ShieldCheck size={22} className="shrink-0 text-emerald-600" />
          <p><strong className="text-slate-800">Private, browser-based processing.</strong> Your PDFs are processed on your device, not uploaded to SurelySend. Password-protected files are not supported. Interactive PDF features, bookmarks and digital signatures may not be preserved. Total generated PDF size is limited to 150 MB.</p>
        </div>
        <section className="mt-8">
          <h2 className="text-xl font-bold">How to split a PDF</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li>Select your PDF document.</li>
            <li>Choose to split every page, split specific ranges, or extract selected pages.</li>
            <li>Split the file and download each PDF or all results in a ZIP.</li>
          </ol>
          <p className="mt-5 text-sm text-slate-600">Need to combine PDFs instead? Use our <Link href="/tools/pdf-merge" className="font-semibold text-emerald-700 hover:underline">PDF Merge tool</Link>.</p>
        </section>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <ToolSeoContent pageName="PDF Split" data={finalToolContent["pdf-split"]} />
      </div>
    </main>
  );
}
