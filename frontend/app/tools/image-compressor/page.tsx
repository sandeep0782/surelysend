"use client";

import PreviewImage from "next/image";
import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useEffect, useRef, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Download, Image as ImageIcon, RotateCcw, Upload, X } from "lucide-react";

type OutputFormat = "image/jpeg" | "image/webp" | "image/png";
type Result = { name: string; originalBytes: number; outputBytes: number; url: string; blob: Blob; width: number; height: number };
const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
const ext = (format: OutputFormat) => format === "image/jpeg" ? "jpg" : format === "image/webp" ? "webp" : "png";

export default function ImageCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [quality, setQuality] = useState(75);
  const [maxWidth, setMaxWidth] = useState("1920");
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const outputUrlRef = useRef("");

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);
  useEffect(() => () => { if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current); }, []);

  function chooseFile(next: File | undefined) {
    setError("");
    if (outputUrlRef.current) { URL.revokeObjectURL(outputUrlRef.current); outputUrlRef.current = ""; }
    setResult(null);
    if (!next) { setFile(null); setSourceUrl(""); return; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
      setError("Please select a JPG, PNG or WebP image."); return;
    }
    if (next.size > 25 * 1024 * 1024) {
      setError("Maximum input file size is 25 MB."); return;
    }
    setFile(next);
    setSourceUrl(URL.createObjectURL(next));
  }

  async function compress() {
    if (!file) return;
    setBusy(true); setError("");
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const limit = Number(maxWidth);
        const ratio = limit > 0 ? Math.min(1, limit / bitmap.width) : 1;
        const width = Math.max(1, Math.round(bitmap.width * ratio));
        const height = Math.max(1, Math.round(bitmap.height * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable in this browser.");
        if (format === "image/jpeg") {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, width, height);
        }
        context.drawImage(bitmap, 0, 0, width, height);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Image encoding failed.")), format, quality / 100);
        });
        if (blob.type !== format) throw new Error("This browser does not support the selected output format.");
        if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current);
        const url = URL.createObjectURL(blob);
        outputUrlRef.current = url;
        const base = file.name.replace(/\.[^.]+$/, "");
        setResult({ name: `${base}-compressed.${ext(format)}`, originalBytes: file.size, outputBytes: blob.size, url, blob, width, height });
      } finally { bitmap.close(); }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to compress this image.");
    } finally { setBusy(false); }
  }

  function reset() {
    chooseFile(undefined); setQuality(75); setMaxWidth("1920"); setFormat("image/webp");
    if (fileInput.current) fileInput.current.value = "";
  }
  function download() {
    if (!result) return;
    const anchor = document.createElement("a");
    anchor.href = result.url; anchor.download = result.name;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
  }
  const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
  return (
    <main className="min-h-screen bg-slate-50">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><ImageIcon size={17} /> Image Tools</p>
          <h1 className="text-3xl font-bold text-slate-900">Image Compressor</h1>
          <p className="mt-2 text-sm text-slate-600">Compress JPG, PNG and WebP images in your browser. No upload required.</p>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3 sm:p-6">
            <div className="flex items-center justify-between"><h2 className="font-bold text-slate-900">Image Settings</h2><button type="button" onClick={reset} className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-emerald-700"><RotateCcw size={15} /> Reset</button></div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => chooseFile(e.target.files?.[0])} />
            <button type="button" onClick={() => fileInput.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }} className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50 px-5 py-10 text-center hover:border-emerald-500">
              <Upload className="mb-3 text-emerald-700" size={30} /><span className="font-semibold text-slate-900">Choose an image or drop it here</span><span className="mt-2 text-xs text-slate-500">JPG, PNG, WebP • Up to 25 MB</span>
            </button>
            {file && <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm"><span className="min-w-0 truncate font-medium text-slate-800">{file.name} ({formatBytes(file.size)})</span><button type="button" onClick={() => chooseFile(undefined)} aria-label="Remove image"><X size={17} /></button></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="format" className="mb-1.5 block text-sm font-semibold text-slate-700">Output Format</label><select id="format" className={input} value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)}><option value="image/webp">WebP (recommended)</option><option value="image/jpeg">JPG</option><option value="image/png">PNG (lossless)</option></select></div>
              <div><label htmlFor="width" className="mb-1.5 block text-sm font-semibold text-slate-700">Maximum Width (px)</label><input id="width" type="number" min="1" max="12000" value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)} className={input} /><p className="mt-1 text-xs text-slate-500">Smaller images stay at original size.</p></div>
            </div>
            <div><div className="mb-2 flex justify-between text-sm font-semibold text-slate-700"><label htmlFor="quality">Compression Quality</label><span>{quality}%</span></div><input id="quality" type="range" min="10" max="100" value={quality} onChange={(e) => setQuality(Number(e.target.value))} disabled={format === "image/png"} className="w-full accent-emerald-600 disabled:opacity-40" /><p className="mt-1 text-xs text-slate-500">Quality applies to JPG and WebP. PNG encoding ignores this setting in most browsers.</p></div>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="button" onClick={compress} disabled={!file || busy || !(Number(maxWidth) >= 1 && Number(maxWidth) <= 12000)} className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Compressing…" : "Compress Image"}</button>
          </section>
          <section className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 font-bold text-slate-900">Image Preview</h2>{sourceUrl ? <div className="space-y-4"><div><p className="mb-2 text-xs font-semibold text-slate-500">Original</p><PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={sourceUrl} alt="Original uploaded image" className="max-h-64 w-full rounded-lg bg-slate-100 object-contain" /></div>{result && <div><p className="mb-2 text-xs font-semibold text-slate-500">Compressed</p><PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={result.url} alt="Compressed image" className="max-h-64 w-full rounded-lg bg-slate-100 object-contain" /></div>}</div> : <div className="flex h-52 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">Your image will appear here</div>}</div>
            {result && <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm"><h2 className="mb-4 font-bold text-slate-900">Compression Results</h2><div className="grid grid-cols-2 gap-4 text-sm"><div><p className="text-slate-500">Original Size</p><p className="font-bold">{formatBytes(result.originalBytes)}</p></div><div><p className="text-slate-500">Output Size</p><p className="font-bold text-emerald-700">{formatBytes(result.outputBytes)}</p></div><div><p className="text-slate-500">Size Change</p><p className="font-bold">{((1 - result.outputBytes / result.originalBytes) * 100).toFixed(1)}% {result.outputBytes <= result.originalBytes ? "smaller" : "larger"}</p></div><div><p className="text-slate-500">Dimensions</p><p className="font-bold">{result.width} × {result.height}</p></div></div><button type="button" onClick={download} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700"><Download size={18} /> Download Image</button></div>}
            <p className="text-xs leading-5 text-slate-500">Processing happens locally in your browser. Output can sometimes be larger than the original, especially with PNG or high quality settings. Animated images are not supported; metadata may be removed.</p>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="image-compressor" />
      </div>
    </main>
  );
}
