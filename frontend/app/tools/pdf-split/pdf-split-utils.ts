import type { PDFDocument } from "pdf-lib";

export type SplitMode = "all" | "ranges" | "extract";

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_PAGES = 500;
export const MAX_OUTPUT_BYTES = 150 * 1024 * 1024;

export type SplitFile = {
  name: string;
  pages: number[];
  blob: Blob;
};

export const bytesLabel = (n: number) =>
  n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / (1024 * 1024)).toFixed(2)} MB`;

export function safeBaseName(name: string): string {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, "-")
    .trim()
    .slice(0, 100)
    .replace(/[. ]+$/, "") || "document";
}

/** Human-facing selections are one-based, output groups preserve input order. */
export function planSplit(mode: SplitMode, selection: string, totalPages: number): number[][] {
  if (!Number.isInteger(totalPages) || totalPages < 1 || totalPages > MAX_PAGES) {
    throw new Error(`Choose a PDF with 1–${MAX_PAGES} pages.`);
  }
  if (mode === "all") {
    return Array.from({ length: totalPages }, (_, i) => [i + 1]);
  }
  if (!selection.trim()) throw new Error("Enter at least one page or page range.");
  if (selection.length > 5000) throw new Error("Page selection is too long.");
  const seen = new Set<number>();
  const groups: number[][] = [];
  for (const item of selection.split(",")) {
    const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(item.trim());
    if (!match) throw new Error("Use page numbers or ranges separated by commas, for example 1-3, 5, 7-9.");
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last > totalPages || last < first) {
      throw new Error(`Invalid range "${item.trim()}". Use ascending page ranges within 1–${totalPages}.`);
    }
    const group: number[] = [];
    for (let page = first; page <= last; page++) {
      if (seen.has(page)) throw new Error(`Page ${page} is selected more than once. Remove overlapping ranges.`);
      seen.add(page);
      group.push(page);
    }
    groups.push(group);
  }
  return mode === "extract" ? [groups.flat()] : groups;
}

export async function createSplitFiles(
  source: PDFDocument,
  mode: SplitMode,
  groups: number[][],
  baseName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<SplitFile[]> {
  const { PDFDocument } = await import("pdf-lib");
  const files: SplitFile[] = [];
  const base = safeBaseName(baseName);
  const width = Math.max(2, String(source.getPageCount()).length);
  const pad = (n: number) => String(n).padStart(width, "0");
  let totalBytes = 0;
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index];
    const result = await PDFDocument.create();
    const pages = await result.copyPages(source, group.map((page) => page - 1));
    for (const page of pages) result.addPage(page);
    const bytes = await result.save();
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_OUTPUT_BYTES) {
      throw new Error("The split files exceed the 150 MB total output limit. Select fewer pages at a time.");
    }
    const range = group.length === 1 ? pad(group[0]) : `${pad(group[0])}-${pad(group[group.length - 1])}`;
    const name = mode === "extract" ? `${base}-extracted.pdf` : mode === "all" ? `${base}-page-${range}.pdf` : `${base}-pages-${range}.pdf`;
    files.push({ name, pages: group, blob: new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" }) });
    onProgress?.(index + 1, groups.length);
    // Yield periodically so the browser can paint progress and respond.
    if ((index + 1) % 4 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return files;
}
