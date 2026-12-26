import path from "node:path";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

export function emailMediaRoot() {
  return path.resolve(
    process.env.EMAIL_MEDIA_DIRECTORY ||
    path.join(process.cwd(), "../media/email")
  );
}

function organizationDirectory(org: string) {
  if (!/^[a-f0-9]{24}$/i.test(org)) {
    throw new Error("Invalid organization.");
  }
  return path.join(emailMediaRoot(), org);
}

function mediaUrl(org: string, filename: string) {
  const base = (
    process.env.EMAIL_MEDIA_PUBLIC_URL ||
    "https://surelysend.com/api/email-media"
  ).replace(/\/$/, "");

  return base + "/" + org + "/" + filename;
}

export async function listEmailMedia(org: string) {
  const directory = organizationDirectory(org);
  await mkdir(directory, { recursive: true });

  const files = await readdir(directory, {
    withFileTypes: true
  });

  return files
    .filter(file => file.isFile() &&
      /^[a-f0-9-]{36}\.(jpg|png)$/.test(file.name))
    .map(file => ({
      filename: file.name,
      url: mediaUrl(org, file.name),
    }));
}

export async function saveEmailMedia(
  org: string,
  buffer: Buffer
) {
  if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  const png = buffer.length >= 24 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([137,80,78,71,13,10,26,10])
    );

  const jpeg = buffer.length >= 4 &&
    buffer[0] === 255 &&
    buffer[1] === 216 &&
    buffer[2] === 255 &&
    buffer[buffer.length - 2] === 255 &&
    buffer[buffer.length - 1] === 217;

  if (!png && !jpeg) {
    throw new Error("Only JPEG and PNG images are supported.");
  }

  const directory = organizationDirectory(org);
  await mkdir(directory, { recursive: true });

  const existing = await listEmailMedia(org);

  if (existing.length >= 500) {
    throw new Error("Organization media library limit reached.");
  }

  const filename = randomUUID() + (png ? ".png" : ".jpg");

  await writeFile(
    path.join(directory, filename),
    buffer,
    { flag: "wx", mode: 0o644 }
  );

  return {
    filename,
    url: mediaUrl(org, filename),
  };
}
