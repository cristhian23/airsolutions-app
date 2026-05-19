import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AirSolutions App",
    short_name: "AirSolutions",
    description: "Agenda móvil para servicios técnicos de climatización.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f7fb",
    theme_color: "#0f766e",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
