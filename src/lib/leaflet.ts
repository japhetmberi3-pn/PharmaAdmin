"use client";

import { useEffect, useState } from "react";
import type * as Leaflet from "leaflet";

/*
 * Cartes OpenStreetMap avec Leaflet : gratuit, sans clé ni compte de facturation.
 * Leaflet a besoin de « window » : chargé uniquement dans le navigateur.
 */

export type L = typeof Leaflet;

let loading: Promise<L> | null = null;
const load = () => (loading ??= import("leaflet").then((m) => (m.default ?? m) as L));

export function useLeaflet(): L | null {
  const [lib, setLib] = useState<L | null>(null);
  useEffect(() => {
    let alive = true;
    load().then((l) => alive && setLib(() => l));
    return () => {
      alive = false;
    };
  }, []);
  return lib;
}

export const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

/** Repère aux couleurs de PharmaConnect (dessiné en CSS, voir .pc-pin dans globals.css). */
export const pinIcon = (l: L) => l.divIcon({ className: "", html: '<div class="pc-pin"></div>', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
export const meIcon = (l: L) => l.divIcon({ className: "", html: '<div class="pc-me" title="Votre position"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
