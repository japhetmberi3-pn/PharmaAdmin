"use client";

import { useEffect, useRef } from "react";
import type { Map as LMap } from "leaflet";
import { Crosshair } from "lucide-react";
import { BRAZZAVILLE, positionOf, type LatLngLiteral } from "@/lib/geo";
import { ATTRIBUTION, meIcon, pinIcon, TILES, useLeaflet } from "@/lib/leaflet";
import type { Pharmacy } from "@/lib/types";

/**
 * Carte OpenStreetMap des pharmacies (une ou plusieurs). Un clic sur un repère ouvre
 * une bulle avec le nom, l'adresse et le lien vers la fiche. `me` : position du visiteur.
 */
export function PharmaciesMap({ pharmacies, me = null, className = "h-[360px]", zoom = 14 }: { pharmacies: Pharmacy[]; me?: LatLngLiteral | null; className?: string; zoom?: number }) {
  const L = useLeaflet();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const points = useRef<[number, number][]>([]);
  const framed = useRef<string | null>(null);

  // Cadrage : toutes les pharmacies (et le visiteur), ou un seul point en gros plan.
  const frame = () => {
    const m = map.current;
    if (!L || !m) return;
    const pts = points.current;
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
    else if (pts.length === 1) m.setView(pts[0], zoom);
    else m.setView([BRAZZAVILLE.lat, BRAZZAVILLE.lng], 13);
  };

  // Carte créée une fois, détruite en quittant la page.
  useEffect(() => {
    if (!L || !el.current || map.current) return;
    const m = L.map(el.current, {
      center: [BRAZZAVILLE.lat, BRAZZAVILLE.lng],
      zoom: 13,
      // Molette active une fois la carte cliquée (sinon elle bloquerait le défilement de la page).
      scrollWheelZoom: false,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 90,
    });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    m.on("click focus", () => m.scrollWheelZoom.enable());
    m.on("mouseout blur", () => m.scrollWheelZoom.disable());
    map.current = m;

    // La carte suit la taille de son cadre (affichage/masquage, rotation du téléphone…).
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
      framed.current = null;
    };
  }, [L]);

  // Repères, à chaque changement de liste ou de position.
  useEffect(() => {
    const m = map.current;
    if (!L || !m) return;
    const layer = L.layerGroup().addTo(m);
    const pts: [number, number][] = [];

    for (const p of pharmacies) {
      const pos = positionOf(p);
      if (!pos) continue;
      pts.push([pos.lat, pos.lng]);
      // Contenu construit avec textContent : aucun nom ne peut injecter de HTML.
      const box = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = p.name;
      const addr = document.createElement("div");
      addr.style.color = "#5d6a66";
      addr.textContent = p.address ?? "";
      const link = document.createElement("a");
      link.href = `/admin/pharmacies/${p.id}`;
      link.textContent = "Ouvrir le dossier →";
      link.style.cssText = "display:inline-block;margin-top:6px;color:#0b3d36;font-weight:600";
      box.append(name, addr, link);
      L.marker([pos.lat, pos.lng], { icon: pinIcon(L), title: p.name, alt: p.name }).bindPopup(box).addTo(layer);
    }
    if (me) {
      pts.push([me.lat, me.lng]);
      L.marker([me.lat, me.lng], { icon: meIcon(L), title: "Votre position", alt: "Votre position", zIndexOffset: 1000 }).addTo(layer);
    }
    points.current = pts;

    // On ne recadre que si les points ont réellement changé : le zoom de l'utilisateur est conservé.
    const key = pts.map((p) => p.join(",")).join(";");
    if (framed.current !== key) {
      framed.current = key;
      frame();
    }

    return () => {
      layer.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- frame lit des refs, pas d'état
  }, [L, pharmacies, me, zoom]);

  return (
    <div className={`relative overflow-hidden rounded-lg border border-line bg-black/[0.04] ${className}`}>
      <div ref={el} className="absolute inset-0" role="region" aria-label="Carte des pharmacies" />
      {L && (
        <button type="button" onClick={frame} className="btn absolute right-3 bottom-8 z-[500] h-9 bg-white px-3 text-xs shadow-md hover:bg-paper" title="Revoir toutes les pharmacies">
          <Crosshair size={14} /> Recentrer
        </button>
      )}
    </div>
  );
}
