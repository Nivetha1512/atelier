import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Atelier — watercolor mix",
    short_name: "Atelier",
    description:
      "Studio PWA: match a reference to your palette with Mixbox recipes.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3E9D7",
    theme_color: "#F3E9D7",
    orientation: "portrait",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
