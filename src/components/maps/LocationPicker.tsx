"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LMap, Marker } from "leaflet";
import { Crosshair, Search } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { BRAZZAVILLE, type LatLngLiteral } from "@/lib/geo";
import { ATTRIBUTION, pinIcon, TILES, useLeaflet } from "@/lib/leaflet";

const round = (v: number) => Math.round(v * 1e7) / 1e7;
type Found = { label: string; latitude: number; longitude: number };

/**
 * Choix de la position de la pharmacie : clic sur la carte, repère à faire glisser,
 * « Ma position » (GPS du téléphone, idéal depuis la pharmacie) ou recherche de l'adresse.
 */
export function LocationPicker({ value, onChange, address }: { value: LatLngLiteral | null; onChange: (v: LatLngLiteral) => void; address?: string | null }) {
  const L = useLeaflet();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const change = useRef(onChange);
  const initial = useRef(value);
  const [query, setQuery] = useState(address ?? "");
  const [found, setFound] = useState<Found[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    change.current = onChange;
  });

  // Carte + repère déplaçable (créés une fois).
  useEffect(() => {
    if (!L || !el.current || map.current) return;
    const start = initial.current ?? BRAZZAVILLE;
    const m = L.map(el.current, { center: [start.lat, start.lng], zoom: initial.current ? 17 : 13, zoomSnap: 0.5, wheelPxPerZoomLevel: 90 });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    const mk = L.marker([start.lat, start.lng], { icon: pinIcon(L), draggable: true, title: "Votre pharmacie", alt: "Votre pharmacie" });
    if (initial.current) mk.addTo(m);
    mk.on("dragend", () => {
      const p = mk.getLatLng();
      change.current({ lat: round(p.lat), lng: round(p.lng) });
    });
    m.on("click", (e) => change.current({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) }));
    map.current = m;
    marker.current = mk;
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, [L]);

  // Le repère suit la valeur (clic, GPS, recherche).
  useEffect(() => {
    if (!map.current || !marker.current || !value) return;
    marker.current.setLatLng([value.lat, value.lng]);
    if (!map.current.hasLayer(marker.current)) marker.current.addTo(map.current);
  }, [value, L]);

  const moveTo = (p: LatLngLiteral, zoom = 17) => {
    onChange({ lat: round(p.lat), lng: round(p.lng) });
    map.current?.setView([p.lat, p.lng], zoom);
  };

  const locate = () => {
    if (!navigator.geolocation) return setMessage("Votre appareil ne permet pas la géolocalisation.");
    setBusy(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        moveTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setMessage(`Position GPS trouvée (précision ≈ ${Math.round(pos.coords.accuracy)} m). Ajustez le repère si besoin.`);
      },
      () => {
        setBusy(false);
        setMessage("Position refusée ou indisponible. Autorisez la localisation, ou placez le repère à la main.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 3) return;
    setBusy(true);
    setMessage(null);
    setFound([]);
    try {
      const results = (await api.get<Found[]>("/geocode", { params: { q: query.trim() } })).data;
      if (!results.length) {
        setMessage("Adresse introuvable. Essayez avec le quartier et la ville, ou placez le repère à la main.");
      } else {
        pick(results[0]);
        setFound(results.slice(1));
      }
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const pick = (r: Found) => {
    moveTo({ lat: r.latitude, lng: r.longitude }, 16);
    setMessage(`Trouvé : ${r.label}. Vérifiez et faites glisser le repère sur l’entrée exacte.`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form onSubmit={search} className="flex min-w-[240px] flex-1 gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Adresse, quartier, ville" className="input" aria-label="Chercher une adresse" />
          <button type="submit" className="btn btn-secondary shrink-0 px-3" disabled={busy} aria-label="Chercher l’adresse">
            <Search size={16} />
          </button>
        </form>
        <button type="button" onClick={locate} disabled={busy} className="btn btn-secondary">
          <Crosshair size={16} /> Ma position
        </button>
      </div>
      <div className="relative h-[380px] overflow-hidden rounded-lg border border-line bg-black/[0.04]">
        <div ref={el} className="absolute inset-0" role="application" aria-label="Carte : cliquez pour placer votre pharmacie" />
      </div>
      <p className="text-xs text-muted">{message ?? "Cliquez sur la carte ou faites glisser le repère jusqu’à l’entrée de la pharmacie."}</p>
      {found.length > 0 && (
        <div className="text-xs">
          <p className="mb-1 text-muted">Autres résultats :</p>
          <ul className="space-y-1">
            {found.map((r) => (
              <li key={`${r.latitude},${r.longitude}`}>
                <button type="button" className="link text-left" onClick={() => pick(r)}>
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
