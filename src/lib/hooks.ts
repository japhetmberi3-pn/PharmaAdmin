"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useToast } from "@/components/Toast";
import { api, clean } from "./api";

/** Lecture d'une ressource de l'API (les filtres font partie de la clé de cache). */
export function useApi<T>(path: string | null, params?: Record<string, unknown>) {
  return useQuery({
    queryKey: [path, params ?? {}],
    queryFn: () => api.get<T>(path!, { params: clean(params) }).then((r) => r.data),
    enabled: path !== null,
    placeholderData: keepPreviousData,
  });
}

/**
 * Action d'écriture : affiche le message du serveur puis rafraîchit les données
 * (listes, fiches, tableau de bord) pour refléter le changement partout.
 */
export function useAction<V = Record<string, unknown>>(method: "post" | "patch" | "delete", path: string | ((v: V) => string)) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (vars: V) => {
      const url = typeof path === "function" ? path(vars) : path;
      return (method === "delete" ? api.delete(url) : api[method](url, vars)).then((r) => r.data as { message?: string } & Record<string, unknown>);
    },
    onSuccess: (data) => {
      if (data?.message) toast(data.message);
      return queryClient.invalidateQueries();
    },
  });
}

/** Filtres d'une liste paginée : changer un filtre ramène à la page 1. */
export function useFilters<F extends Record<string, string>>(initial: F) {
  const [filters, setFilters] = useState<F & { page: number }>({ ...initial, page: 1 });
  const set = useCallback(<K extends keyof F>(key: K, value: F[K]) => setFilters((f) => ({ ...f, [key]: value, page: 1 })), []);
  const setPage = useCallback((page: number) => setFilters((f) => ({ ...f, page })), []);
  return { filters, set, setPage };
}
