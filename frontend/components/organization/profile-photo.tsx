"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { Camera, UserRound } from "lucide-react";

const endpoint = "/api/proxy/auth/me/photo";
const changeEvent = "surelysend:profile-photo-updated";

function useProfilePhoto() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    function changed(event: Event) {
      controller.abort();
      setPhoto((event as CustomEvent<string | null>).detail);
      setLoading(false);
      setError("");
    }
    window.addEventListener(changeEvent, changed);
    fetch(endpoint, { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load profile picture.");
        const result = await response.json();
        if (!controller.signal.aborted) setPhoto(result.photo || null);
      })
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load profile picture."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => {
      controller.abort();
      window.removeEventListener(changeEvent, changed);
    };
  }, []);
  return { photo, loading, error };
}

function Avatar({ photo, large = false }: { photo: string | null; large?: boolean }) {
  return (
    <span className={"inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-50 text-[#00A878] " + (large ? "size-20" : "size-full")}>
      {photo ? <Image src={photo} alt="" width={384} height={384} unoptimized className="size-full object-cover" />
        : <UserRound aria-hidden="true" className={large ? "size-9" : "size-5"} />}
    </span>
  );
}

export function ProfileMenuAvatar() {
  const { photo } = useProfilePhoto();
  return <Avatar photo={photo} />;
}

async function preparePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP image up to 8 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 384;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image processing unavailable.");
    const side = Math.min(bitmap.width, bitmap.height);
    if (!side) throw new Error("Invalid image.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 384, 384);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 384, 384);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { bitmap.close(); }
}

export function ProfilePhotoEditor() {
  const { photo, loading, error: loadError } = useProfilePhoto();
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function save(next: string | null) {
    const response = await fetch(endpoint, {
      method: "PUT", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ photo: next }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Unable to save profile picture.");
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: result.photo || null }));
    setMessage(next ? "Profile picture updated." : "Profile picture removed.");
  }

  async function upload(file: File) {
    setSaving(true); setError(""); setMessage("");
    try {
      const next = await preparePhoto(file);
      setPreview(next);
      await save(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload picture.");
    } finally { setSaving(false); setPreview(null); }
  }

  async function remove() {
    setSaving(true); setError(""); setMessage("");
    try { await save(null); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to remove picture."); }
    finally { setSaving(false); }
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar photo={preview || photo} large />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">Profile picture</h2>
          <p className="mt-1 text-sm text-gray-500">JPG, PNG or WebP, up to 8 MB.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file && !saving) void upload(file);
              }} />
            <button type="button" disabled={saving || loading} onClick={() => input.current?.click()}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#00A878] px-3 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
              <Camera size={15} /> {saving ? "Saving..." : photo ? "Change picture" : "Add picture"}
            </button>
            {photo && <button type="button" disabled={saving || loading} onClick={() => void remove()}
              className="inline-flex h-9 items-center rounded-lg border bg-white px-3 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50">
              Remove
            </button>}
          </div>
          {(error || loadError) && <p role="alert" className="mt-2 text-sm text-red-600">{error || loadError}</p>}
          {message && <p role="status" className="mt-2 text-sm text-emerald-700">{message}</p>}
        </div>
      </div>
    </section>
  );
}
