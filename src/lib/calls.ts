"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/AuthProvider";
import { api } from "./api";
import type { CallRow } from "./crm";

/** ringover ou pbx : le poste du collaborateur sonne ; phone : il compose depuis son téléphone. */
export type DialMode = "ringover" | "pbx" | "phone";
type Live = { enabled: boolean; can_dial: boolean; dial_mode: DialMode; calls: CallRow[] };

/** Appels en cours : relus toutes les 4 secondes quand la téléphonie est branchée, presque jamais sinon. */
export function useLiveCalls() {
  const { can } = useAuth();
  return useQuery({
    queryKey: ["/calls/live"],
    queryFn: () => api.get<Live>("/calls/live").then((r) => r.data),
    enabled: can("calls.use"),
    refetchInterval: (q) => (q.state.data?.enabled ? 4_000 : 5 * 60_000),
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });
}
