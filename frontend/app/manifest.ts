import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SurelySend",
    short_name: "SurelySend",
    description: "WhatsApp, email marketing, AI voice calling and free online tools.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00BF83",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
