export function validateProductUrl(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;

  if (typeof value !== "string") {
    throw new Error("Product URL must be a string");
  }

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  if (trimmed.length > 2048) {
    throw new Error("Product URL is too long");
  }

  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Enter a valid product URL");
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !parsed.hostname
  ) {
    throw new Error("Product URL must be HTTP or HTTPS");
  }

  return parsed.toString();
}

export function buildQrImageCaption(
  message: string,
  productUrl?: string
): string {
  const caption = message.trim();
  const url = validateProductUrl(productUrl);

  if (!url) return caption;

  if (caption.includes(url)) return caption;

  return [caption, `Shop Now: ${url}`]
    .filter(Boolean)
    .join("\n\n");
}
