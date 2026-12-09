export type LatLngLiteral = { lat: number; lng: number };

/** Centre de Brazzaville, vue par défaut des cartes. */
export const BRAZZAVILLE: LatLngLiteral = { lat: -4.2634, lng: 15.2429 };

export function positionOf(p: { latitude?: number | null; longitude?: number | null }): LatLngLiteral | null {
  return p.latitude != null && p.longitude != null ? { lat: Number(p.latitude), lng: Number(p.longitude) } : null;
}
