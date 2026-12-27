import type { Request, Response } from "express";
import { User } from "../models/User";

const prefix = "data:image/jpeg;base64,";
const maxBytes = 256 * 1024;

// Restrict stored images to bounded, canonical JPEG data. No SVG, external
// URLs, filenames, or user-supplied account identifiers are accepted.
export function isProfilePhoto(value: unknown): value is string {
  if (typeof value !== "string" || !value.startsWith(prefix) ||
      value.length > prefix.length + Math.ceil(maxBytes / 3) * 4) return false;
  const encoded = value.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length < 10 || bytes.length > maxBytes ||
      bytes.toString("base64") !== encoded ||
      bytes.readUInt16BE(0) !== 0xffd8 ||
      bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return false;

  // Read the JPEG frame dimensions before the scan data.
  let pos = 2;
  while (pos + 4 <= bytes.length) {
    if (bytes[pos++] !== 0xff) return false;
    while (bytes[pos] === 0xff) pos++;
    const marker = bytes[pos++];
    if (marker === 0xda || marker === 0xd9 || pos + 2 > bytes.length) return false;
    const length = bytes.readUInt16BE(pos);
    if (length < 2 || pos + length > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8 || bytes[pos + 2] !== 8) return false;
      const height = bytes.readUInt16BE(pos + 3);
      const width = bytes.readUInt16BE(pos + 5);
      return width > 0 && height > 0 && width <= 512 && height <= 512;
    }
    pos += length;
  }
  return false;
}

export async function getProfilePhoto(req: Request, res: Response) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!req.authUser) return res.status(401).json({ message: "Authentication required." });
  try {
    const user = await User.findOne({ _id: req.authUser.id, status: "active" })
      .select("+profilePhoto");
    if (!user) return res.status(404).json({ message: "Profile unavailable." });
    return res.json({ photo: user.profilePhoto || null });
  } catch {
    return res.status(500).json({ message: "Unable to load profile picture." });
  }
}

export async function updateProfilePhoto(req: Request, res: Response) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!req.authUser) return res.status(401).json({ message: "Authentication required." });
  if (!req.is("application/json") || req.get("sec-fetch-site") !== "same-origin") {
    return res.status(403).json({ message: "Invalid profile update request." });
  }
  const photo: unknown = req.body?.photo;
  if (photo !== null && !isProfilePhoto(photo)) {
    return res.status(400).json({ message: "Invalid picture. Please select a supported image." });
  }
  try {
    const updated = await User.updateOne(
      { _id: req.authUser.id, status: "active" },
      photo === null ? { $unset: { profilePhoto: 1 } } : { $set: { profilePhoto: photo } },
      { runValidators: true }
    );
    if (!updated.matchedCount) return res.status(404).json({ message: "Profile unavailable." });
    return res.json({ photo });
  } catch {
    return res.status(500).json({ message: "Unable to update profile picture." });
  }
}
