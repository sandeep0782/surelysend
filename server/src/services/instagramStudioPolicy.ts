export const MAX_IMAGE_BYTES = 650 * 1024;
export const MAX_LATENESS_MS = 15 * 60 * 1000;
export const MAX_ATTEMPTS = 3;

export function scheduledDate(value: unknown, now = Date.now()): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const date = new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time) || date.toISOString() !== (value.length === 20 ? value.slice(0,-1)+".000Z" : value)) return null;
  if (!Number.isFinite(time) || time < now + 30_000 || time > now + 90 * 86400_000) return null;
  return date;
}
export function retryBeforePublish(attempts: number, retryable: boolean, scheduled: number, now = Date.now()) {
  return retryable && attempts < MAX_ATTEMPTS && now + 30000 * attempts <= scheduled + MAX_LATENESS_MS;
}
export function isJpeg(bytes: Uint8Array): boolean {
  if (bytes.length < 4 || bytes.length > MAX_IMAGE_BYTES || bytes[0] !== 255 || bytes[1] !== 216 || bytes[bytes.length-2] !== 255 || bytes[bytes.length-1] !== 217) return false;
  // Read JPEG SOF dimensions, rejecting malformed segments and non-photo files.
  for (let i = 2; i + 4 < bytes.length;) {
    if (bytes[i++] !== 255) return false;
    while (bytes[i] === 255) i++;
    const marker = bytes[i++];
    if (marker === 0xda || marker === 0xd9) return false;
    if (i+1 >= bytes.length) return false;
    const length = bytes[i]*256 + bytes[i+1];
    if (length < 2 || i+length > bytes.length) return false;
    if ([0xc0,0xc1,0xc2].includes(marker)) {
      if (length < 8) return false;
      const h = bytes[i+3]*256+bytes[i+4], w = bytes[i+5]*256+bytes[i+6];
      return w >= 320 && w <= 1440 && h > 0 && w/h >= 0.8 && w/h <= 1.91 && h <= 1800;
    }
    i += length;
  }
  return false;
}

export function publicationDisposition(publishRequested: boolean, attempts: number, retryable: boolean, scheduled: number, now = Date.now()): "uncertain" | "scheduled" | "failed" {
  if (publishRequested) return "uncertain";
  return retryBeforePublish(attempts,retryable,scheduled,now) ? "scheduled" : "failed";
}
