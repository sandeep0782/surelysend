"use client";

import PreviewImage from "next/image";
import LiveToolGuide from "@/components/tools/LiveToolGuide";
import { useCallback, useEffect, useRef, useState } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Download, ImagePlus, RotateCcw, Maximize2 } from "lucide-react";

type Format = "image/jpeg" | "image/png" | "image/webp";
type Dimensions = { width: number; height: number };
const formatExtension: Record<Format, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const prettyBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;

export default function ImageResizerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [original, setOriginal] = useState<Dimensions | null>(null);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [lockRatio, setLockRatio] = useState(true);
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [resultUrl, setResultUrl] = useState("");
  const [resultSize, setResultSize] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef("");
  const resultRef = useRef("");

  const clearResult = useCallback(() => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResultUrl("");
    setResultSize(null);
  }, []);

  const reset = useCallback(() => {
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current);
    sourceRef.current = "";
    setSourceUrl("");
    clearResult();
    setFile(null);
    setOriginal(null);
    setWidth("");
    setHeight("");
    setLockRatio(true);
    setFormat("image/jpeg");
    setQuality(90);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }, [clearResult]);

  useEffect(() => () => {
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current);
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
  }, []);

  async function chooseFile(selected?: File) {
    if (!selected) return;
    reset();
    if (!selected.type.startsWith("image/")) {
      setError("Choose a supported image file (JPG, PNG, or WebP).");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setError("Supported formats: JPG, PNG and WebP.");
      return;
    }
    if (selected.size > 25 * 1024 * 1024) {
      setError("Choose an image smaller than 25 MB.");
      return;
    }
    const url = URL.createObjectURL(selected);
    const image = new Image();
    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight) {
        URL.revokeObjectURL(url);
        setError("Unable to read the image dimensions.");
        return;
      }
      sourceRef.current = url;
      setSourceUrl(url);
      setFile(selected);
      setOriginal({ width: image.naturalWidth, height: image.naturalHeight });
      setWidth(String(image.naturalWidth));
      setHeight(String(image.naturalHeight));
      setFormat(selected.type as Format);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("This image could not be opened in your browser.");
    };
    image.src = url;
  }

  function updateWidth(value: string) {
    setWidth(value);
    clearResult();
    if (lockRatio && original && Number(value) > 0) {
      setHeight(String(Math.max(1, Math.round(Number(value) * original.height / original.width))));
    }
  }
  function updateHeight(value: string) {
    setHeight(value);
    clearResult();
    if (lockRatio && original && Number(value) > 0) {
      setWidth(String(Math.max(1, Math.round(Number(value) * original.width / original.height))));
    }
  }

  async function resize() {
    if (!sourceUrl || !file) return;
    const w = Number(width);
    const h = Number(height);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 12000 || h > 12000 || w * h > 50_000_000) {
      setError("Enter valid dimensions (1–12,000 px per side, maximum 50 megapixels).");
      return;
    }
    setBusy(true);
    setError("");
    clearResult();
    try {
      const image = new Image();
      image.src = sourceUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not available in this browser.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      if (format === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, w, h);
      }
      context.drawImage(image, 0, 0, w, h);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality / 100));
      if (!blob) throw new Error("Image conversion failed. Try a different format.");
      if (blob.type !== format) throw new Error("Your browser does not support the selected output format.");
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResultUrl(url);
      setResultSize(blob.size);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resize the image.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <SurelySendHeader />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-emerald-700">SurelySend Free Tools</p>
          <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl"><Maximize2 className="text-emerald-600" /> Image Resizer</h1>
          <p className="mt-3 max-w-3xl text-slate-600">Resize JPG, PNG and WebP images to exact pixel dimensions. Keep the original aspect ratio or set custom dimensions. Your images stay in your browser.</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div>
              <h2 className="mb-3 text-lg font-semibold">1. Upload an image</h2>
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void chooseFile(event.target.files?.[0])} />
              <button type="button" onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void chooseFile(event.dataTransfer.files[0]); }} className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 px-5 py-10 text-center transition hover:border-emerald-500 hover:bg-emerald-50">
                <ImagePlus className="h-9 w-9 text-emerald-600" />
                <span className="font-semibold text-emerald-800">Choose an image or drop it here</span>
                <span className="text-sm text-slate-500">JPG, PNG, WebP · Up to 25 MB</span>
              </button>
              {file && original && <p className="mt-3 break-all text-sm text-slate-600">{file.name} · {original.width} × {original.height} px · {prettyBytes(file.size)}</p>}
            </div>
            <div>
              <h2 className="mb-4 text-lg font-semibold">2. Set new dimensions</h2>
              <div className="grid grid-cols-2 gap-4">
                <label className="block text-sm font-medium text-slate-700">Width (px)<input type="number" min="1" max="12000" value={width} onChange={(event) => updateWidth(event.target.value)} placeholder="Width" className={`mt-2 ${inputClass}`} /></label>
                <label className="block text-sm font-medium text-slate-700">Height (px)<input type="number" min="1" max="12000" value={height} onChange={(event) => updateHeight(event.target.value)} placeholder="Height" className={`mt-2 ${inputClass}`} /></label>
              </div>
              <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-700"><input type="checkbox" checked={lockRatio} onChange={(event) => { setLockRatio(event.target.checked); clearResult(); }} className="h-4 w-4 accent-emerald-600" /> Maintain aspect ratio</label>
              <div className="mt-4 flex flex-wrap gap-2">
                {[{label:"50%", scale:0.5},{label:"75%",scale:0.75},{label:"100%",scale:1},{label:"200%",scale:2}].map(({label,scale}) => <button key={label} type="button" disabled={!original} onClick={() => { if (!original) return; setWidth(String(Math.max(1,Math.round(original.width * scale)))); setHeight(String(Math.max(1,Math.round(original.height * scale)))); clearResult(); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-emerald-400 hover:text-emerald-700 disabled:opacity-40">{label}</button>)}
              </div>
            </div>
            <div>
              <h2 className="mb-4 text-lg font-semibold">3. Output settings</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">File format<select value={format} onChange={(event) => { setFormat(event.target.value as Format); clearResult(); }} className={`mt-2 ${inputClass}`}><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
                <label className="block text-sm font-medium text-slate-700">Quality: {quality}%<input type="range" min="10" max="100" step="5" value={quality} disabled={format === "image/png"} onChange={(event) => { setQuality(Number(event.target.value)); clearResult(); }} className="mt-5 w-full accent-emerald-600 disabled:opacity-40" /></label>
              </div>
              {format === "image/png" && <p className="mt-2 text-xs text-slate-500">PNG uses lossless encoding; the quality slider does not apply.</p>}
              {format === "image/jpeg" && <p className="mt-2 text-xs text-slate-500">Transparent pixels are filled with white for JPG output.</p>}
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={!file || busy} onClick={() => void resize()} className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Resizing…" : "Resize Image"}</button>
              <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 font-medium hover:bg-slate-50"><RotateCcw size={17} /> Reset</button>
            </div>
          </section>
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-semibold">Preview & download</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div><h3 className="mb-2 text-sm font-semibold text-slate-600">Original</h3><div className="flex min-h-52 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2">{sourceUrl ? <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={sourceUrl} alt="Original uploaded image" className="max-h-64 max-w-full object-contain" /> : <span className="text-sm text-slate-400">No image selected</span>}</div>{original && file && <p className="mt-2 text-xs text-slate-500">{original.width} × {original.height} px · {prettyBytes(file.size)}</p>}</div>
              <div><h3 className="mb-2 text-sm font-semibold text-slate-600">Resized</h3><div className="flex min-h-52 items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2">{resultUrl ? <PreviewImage unoptimized width={0} height={0} style={{ width: "100%", height: "auto" }} src={resultUrl} alt="Resized image preview" className="max-h-64 max-w-full object-contain" /> : <span className="text-sm text-slate-400">Your result appears here</span>}</div>{resultSize !== null && <p className="mt-2 text-xs text-slate-500">{width} × {height} px · {prettyBytes(resultSize)}</p>}</div>
            </div>
            {file && resultSize !== null && <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700"><span className="font-semibold">File size change: </span>{resultSize < file.size ? `${((1-resultSize/file.size)*100).toFixed(1)}% smaller` : resultSize > file.size ? `${((resultSize/file.size-1)*100).toFixed(1)}% larger` : "No change"}</div>}
            {resultUrl && file && <a href={resultUrl} download={`${file.name.replace(/\.[^.]+$/, "")}-resized.${formatExtension[format]}`} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white transition hover:bg-emerald-700"><Download size={19} /> Download Resized Image</a>}
            <p className="text-sm leading-6 text-slate-500">All processing happens locally in your browser. Resizing can increase file size, especially when enlarging images or switching to PNG. For best results, keep the aspect ratio locked.</p>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
        <LiveToolGuide slug="image-resizer" />
      </div>
    </main>
  );
}
