import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Executive OS",
    short_name: "EOS",
    description: "Segundo cerebro gerencial",
    start_url: "/hoy",
    display: "standalone",
    background_color: "#F4F5F7",
    theme_color: "#4F46E5",
    lang: "es",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
