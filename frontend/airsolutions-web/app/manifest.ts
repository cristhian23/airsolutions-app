import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ruteo",
    short_name: "Ruteo",
    description: "Agenda móvil para coordinar y dar seguimiento a servicios técnicos.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6FAFD",
    theme_color: "#08213D",
    icons: [
      {
        src: "/pwa/favicon.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/pwa/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
