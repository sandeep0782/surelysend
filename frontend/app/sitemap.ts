import type { MetadataRoute } from "next";

const baseUrl = "https://surelysend.com";

const publicRoutes = [
  "/",
  "/about",
  "/contact",
  "/privacy-policy",
  "/terms-and-conditions",
  "/cookie-policy",
  "/disclaimer",
  "/tools",
  "/tools/age-calculator",
  "/tools/break-even-calculator",
  "/tools/compound-interest-calculator",
  "/tools/ctc-to-inhand-calculator",
  "/tools/date-difference-calculator",
  "/tools/discount-calculator",
  "/tools/emi-calculator",
  "/tools/fd-calculator",
  "/tools/gst-calculator",
  "/tools/gst-invoice-generator",
  "/tools/hra-calculator",
  "/tools/hsn-sac-finder",
  "/tools/image-compressor",
  "/tools/image-resizer",
  "/tools/jpg-to-png-converter",
  "/tools/marketplace-profit-calculator",
  "/tools/markup-calculator",
  "/tools/pdf-merge",
  "/tools/flipkart-label-cropper",
  "/tools/pdf-split",
  "/tools/percentage-calculator",
  "/tools/profit-margin-calculator",
  "/tools/reverse-gst",
  "/tools/sip-calculator"
];

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
