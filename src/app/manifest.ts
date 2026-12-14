import type { MetadataRoute } from "next";

/** Back-office installable comme application sur ordinateur (Chrome, Edge) et téléphone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/admin",
    name: "PharmaConnect Admin",
    short_name: "PC Admin",
    description: "Back-office PharmaConnect : pharmacies, stocks, commandes, livraisons, comptabilité.",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f7",
    theme_color: "#111827",
    lang: "fr",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Commandes", url: "/admin/orders" },
      { name: "Stocks", url: "/admin/stock" },
      { name: "Livraisons", url: "/admin/livraisons" },
    ],
  };
}
