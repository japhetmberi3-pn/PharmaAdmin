"use client";

import { useParams } from "next/navigation";
import { useApi } from "./hooks";
import type { Pharmacy } from "./types";

export type Workspace = {
  pharmacy: Pharmacy;
  role: { slug: string; name: string } | null;
  permissions: string[];
};

/** Espace de l'officine affichée (fiche, rôle et permissions DANS cette pharmacie, vérifiés par le serveur). */
export function useOfficine(shopId: number | null) {
  return useApi<Workspace>(shopId ? `/officine/${shopId}` : null);
}

/** Numéro de la pharmacie dans l'URL /admin/officine/[shopId]/… */
export function useShopId() {
  const { shopId } = useParams<{ shopId: string }>();
  return Number(shopId);
}

/** Préfixe des appels d'API de l'officine courante. */
export const officineApi = (shopId: number, path = "") => `/officine/${shopId}${path}`;

export const MOVEMENT_LABEL: Record<string, string> = {
  entree: "Entrée",
  sortie: "Sortie",
  ajustement: "Ajustement",
  inventaire: "Inventaire",
  retrait_lot: "Retrait de lot",
  commande: "Commande client",
  "commande modifiée": "Commande modifiée",
  annulation: "Annulation de commande",
  expiration: "Réservation expirée",
  ajustement_site: "Ajustement",
  système: "Système",
  vente_comptoir: "Vente au comptoir",
  annulation_vente: "Vente annulée",
};

export const BATCH_STATUS: Record<string, [string, "green" | "amber" | "red" | "gray" | "blue"]> = {
  ok: ["En rayon", "green"],
  expiring: ["Péremption proche", "amber"],
  expired: ["Périmé", "red"],
  empty: ["Épuisé", "gray"],
  withdrawn: ["Retiré", "gray"],
};
