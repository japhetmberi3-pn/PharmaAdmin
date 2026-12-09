"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { api, getToken, setToken, subscribeToken } from "@/lib/api";
import type { Staff } from "@/lib/types";

type Auth = {
  status: "loading" | "guest" | "authenticated";
  user: Staff | null;
  can: (permission: string) => boolean;
  login: (email: string, password: string) => Promise<Staff>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);
const noop = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = useSyncExternalStore(subscribeToken, getToken, () => null);
  // Vrai seulement côté navigateur, une fois la page hydratée (le jeton est dans localStorage).
  const hydrated = useSyncExternalStore(noop, () => true, () => false);

  const me = useQuery({
    queryKey: ["me", token],
    queryFn: () => api.get<{ user: Staff }>("/me").then((r) => r.data.user),
    enabled: !!token,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const user = token ? (me.data ?? null) : null;
  const status: Auth["status"] = !hydrated || (token && me.isPending) ? "loading" : user ? "authenticated" : "guest";

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<{ token: string; user: Staff }>("/login", { email, password });
      queryClient.setQueryData(["me", data.token], data.user);
      setToken(data.token);
      return data.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/logout");
    } catch {
      // Jeton déjà expiré : on ferme la session localement de toute façon.
    }
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<Auth>(
    () => ({ status, user, login, logout, can: (p) => !!user?.permissions.includes(p) }),
    [status, user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth hors de AuthProvider");
  return auth;
}
