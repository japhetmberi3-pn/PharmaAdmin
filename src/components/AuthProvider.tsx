"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { disablePush } from "@/lib/push";
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { api, getToken, setToken, subscribeToken } from "@/lib/api";
import type { Staff } from "@/lib/types";

type Auth = {
  status: "loading" | "guest" | "authenticated";
  user: Staff | null;
  can: (permission: string) => boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  verifyTwoFactor: (challenge: string, code: string) => Promise<Staff>;
  logout: () => Promise<void>;
};

/** Connexion faite, ou code de double authentification à demander. */
export type LoginResult = { user: Staff; challenge?: undefined } | { challenge: string; user?: undefined };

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
    async (email: string, password: string): Promise<LoginResult> => {
      const { data } = await api.post<{ token?: string; user?: Staff; two_factor?: boolean; challenge?: string }>("/login", { email, password });
      // Double authentification : le mot de passe seul ne suffit pas, il faut le code de l'application.
      if (data.two_factor && data.challenge) return { challenge: data.challenge };
      queryClient.setQueryData(["me", data.token], data.user);
      setToken(data.token!);
      return { user: data.user! };
    },
    [queryClient],
  );

  const verifyTwoFactor = useCallback(
    async (challenge: string, code: string) => {
      const { data } = await api.post<{ token: string; user: Staff }>("/login/two-factor", { challenge, code });
      queryClient.setQueryData(["me", data.token], data.user);
      setToken(data.token);
      return data.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    // Plus d'alertes de ce compte sur ce poste après la déconnexion.
    await disablePush().catch(() => {});
    try {
      await api.post("/logout");
    } catch {
      // Jeton déjà expiré : on ferme la session localement de toute façon.
    }
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<Auth>(
    () => ({ status, user, login, verifyTwoFactor, logout, can: (p) => !!user?.permissions.includes(p) }),
    [status, user, login, verifyTwoFactor, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth hors de AuthProvider");
  return auth;
}
