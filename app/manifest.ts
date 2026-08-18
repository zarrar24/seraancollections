import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Seraan Collection",
    short_name: "Seraan",
    description: "Luxury perfumes for men, women and unisex wear, delivered across Pakistan.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4eee5",
    theme_color: "#2b1c16",
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
