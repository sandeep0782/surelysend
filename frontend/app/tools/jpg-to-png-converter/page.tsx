"use client";

import PreviewImage from "next/image";
import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useCallback, useEffect, useRef, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { ArrowRight, Download, Image as ImageIcon, RefreshCcw, Upload, X } from "lucide-react";

type Converted = { name: string; url: string; size: number; width: number; height: number };
const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
const MAX_SIZE = 25 * 1024 * 1024;

export default function JpgToPngConverterPage() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [result, setResult] = useState<Converted | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const originalUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, []);

  const clearResult = useCallback(() => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setResult(null);
  }, []);

  const reset = useCallback(() => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    originalUrlRef.current = null;
    clearResult();
    setOriginalUrl(null);
    setFile(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }, [clearResult]);

  const selectFile = useCallback((candidate?: File) => {
    if (!candidate) return;
    setError("");
    if (!(/\.(jpe?g)$/i.test(candidate.name) || candidate.type === "image/jpeg")) {
      setError("Please choose a JPG or JPEG image.");
      return;
    }
    if (candidate.size > MAX_SIZE) {
      setError("Maximum supported file size is 25 MB.");
      return;
    }
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    clearResult();
    const url = URL.createObjectURL(candidate);
    originalUrlRef.current = url;
    setOriginalUrl(url);
    setFile(candidate);
  }, [clearResult]);

  const convert = useCallback(async () => {
    if (!file || !originalUrl) return;
    setBusy(true);
    setError("");
    clearResult();
    try {
      const img = new window.Image();
      img.decoding = "async";
      img.src = originalUrl;
      await img.decode();
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      if (!width || !height || width * height > 50_000_000) throw new Error("Image is too large. Maximum output is 50 megapixels.");
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not supported by this browser.");
      context.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create PNG output.")), "image/png");
      });
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ name: file.name.replace(/\.[^.]+$/, "") + ".png", url, size: blob.size, width, height });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Conversion failed. Please try another JPG image.");
    } finally {
      setBusy(false);
    }
  }, [file, originalUrl, clearResult]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SurelySendHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><ImageIcon size={27} /></div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">JPG to PNG Converter</h1>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">Convert JPG and JPEG images into lossless PNG files online. Your images stay on your device—no uploads or sign-up required.</p>
        </div>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <input ref={inputRef} type="file" accept="image/jpeg,.jpg,.jpeg" className="hidden" onChange={(event) => selectFile(event.target.files?.[0])} />
          {!file ? (
            <div role="button" tabIndex={0} onClick={() => inputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0]); }} className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition ${dragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 bg-slate-50 hover:border-emerald-400"}`}>
              <Upload className="mx-auto mb-4 text-emerald-600" size={35} />
              <p className="text-lg font-semibold">Drop a JPG image here</p>
              <p className="mt-2 text-sm text-slate-500">or click to browse your files · Up to 25 MB</p>
              <span className="mt-5 inline-flex rounded-lg bg-emerald-600 px-5 py-2.5 font-semibold text-white">Choose JPG Image</span>
            </div>
          ) : (
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0"><p className="truncate font-semibold">{file.name}</p><p className="text-sm text-slate-500">Original JPG · {formatBytes(file.size)}</p></div>
                <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"><X size={16} /> Remove</button>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="overflow-hidden rounded-xl border border-slate-200"><div className="bg-slate-100 px-4 py-2 text-sm font-semibold">Original JPG</div><div className="flex h-64 items-center justify-center bg-slate-50 p-3">{originalUrl && <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={originalUrl} alt="Original JPG preview" className="max-h-full max-w-full object-contain" />}</div><p className="px-4 py-3 text-sm text-slate-600">{formatBytes(file.size)}</p></div>
                <div className="overflow-hidden rounded-xl border border-slate-200"><div className="bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800">Converted PNG</div><div className="flex h-64 items-center justify-center bg-slate-50 p-3">{result ? <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={result.url} alt="Converted PNG preview" className="max-h-full max-w-full object-contain" /> : <div className="text-center text-slate-400"><ImageIcon className="mx-auto mb-2" size={32} /><p className="text-sm">Your PNG preview will appear here</p></div>}</div><p className="px-4 py-3 text-sm text-slate-600">{result ? `${formatBytes(result.size)} · ${result.width} × ${result.height} px` : "Not converted yet"}</p></div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={convert} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"><ArrowRight size={18} /> {busy ? "Converting…" : result ? "Convert Again" : "Convert to PNG"}</button>
                {result && <a href={result.url} download={result.name} className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-6 py-3 font-semibold text-emerald-700 hover:bg-emerald-50"><Download size={18} /> Download PNG</a>}
                <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 font-medium hover:bg-slate-50"><RefreshCcw size={17} /> Choose Another</button>
              </div>
            </div>
          )}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <p className="mt-5 text-xs text-slate-500">PNG uses lossless encoding and may be larger than JPG. Converting to PNG cannot restore detail already lost in the original JPG. Original dimensions are preserved.</p>
        </section>
        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          {[{ title: "Private", body: "All conversion happens locally in your browser." }, { title: "Full resolution", body: "Keeps the original image width and height." }, { title: "Free", body: "No account, watermark or additional packages." }].map((item) => <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">{item.title}</h2><p className="mt-2 text-sm text-slate-600">{item.body}</p></div>)}
        </section>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="jpg-to-png-converter" />
      </div>
    </main>
  );
}
