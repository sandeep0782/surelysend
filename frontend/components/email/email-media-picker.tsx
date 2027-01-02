"use client";

import PreviewImage from "next/image";
import { useState } from "react";
import { Upload, Images } from "lucide-react";
import { emailRequest } from "@/lib/email-campaign-api";

type MediaImage = {
  filename: string;
  url: string;
};

export function EmailMediaPicker({
  organizationId,
  onSelect,
}: {
  organizationId: string;
  onSelect: (url: string) => void;
}) {
  const [images, setImages] = useState<MediaImage[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setError("");

    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Maximum image size is 5 MB.");
      }

      const body = new FormData();
      body.append("image", file);

      const image = await emailRequest<MediaImage>(
        organizationId,
        "/media",
        { method: "POST", body }
      );

      setImages(current => [image, ...current]);
      onSelect(image.url);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error
        ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function browse() {
    if (open) {
      setOpen(false);
      return;
    }

    setBusy(true);
    setError("");

    try {
      const result = await emailRequest<MediaImage[]>(
        organizationId,
        "/media"
      );

      setImages(result);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error
        ? err.message : "Unable to load media.");
    } finally {
      setBusy(false);
    }
  }

  const button =
    "inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs hover:bg-gray-50";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <label className={button}>
          <Upload size={14}/>
          {busy ? "Please wait..." : "Upload Image"}
          <input
            type="file"
            accept="image/jpeg,image/png"
            className="hidden"
            disabled={busy}
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>

        <button
          type="button"
          className={button}
          disabled={busy}
          onClick={() => void browse()}
        >
          <Images size={14}/>
          Media Library
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}

      {open && (
        <div className="max-h-72 overflow-y-auto rounded-lg border p-2">
          <div className="grid grid-cols-3 gap-2">
            {images.map(image => (
              <button
                type="button"
                key={image.filename}
                className="overflow-hidden rounded-lg border hover:border-emerald-500"
                onClick={() => {
                  onSelect(image.url);
                  setOpen(false);
                }}
              >
                <PreviewImage unoptimized width={400} height={400} style={{ width: "100%", height: "auto" }}
                  src={image.url}
                  alt="Select marketing image"
                  loading="lazy"
                  className="aspect-square w-full object-contain"
                />
              </button>
            ))}
          </div>

          {!images.length && (
            <p className="p-4 text-center text-xs text-gray-500">
              No uploaded images yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
