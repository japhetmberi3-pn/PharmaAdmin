import axios, { AxiosError } from "axios";

/*
 * Client de l'API du back-office : même backend que PharmaConnect (port 8001),
 * l'en-tête X-App « pharmaconnect-admin » sélectionne la base du back-office
 * (comptes de l'équipe, rôles, journaux) et les données PharmaConnect.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8001/api/backoffice";
const TOKEN_KEY = "pc_admin_token";

/* ---------- Jeton de session (localStorage, partagé entre onglets) ---------- */

const listeners = new Set<() => void>();

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
  listeners.forEach((l) => l());
}

export function subscribeToken(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === TOKEN_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/* ---------- Instance Axios ---------- */

export const api = axios.create({
  baseURL: API_URL,
  headers: { Accept: "application/json", "X-App": "pharmaconnect-admin" },
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError) => {
    // Session expirée ou révoquée (compte désactivé, mot de passe réinitialisé) : retour à la connexion.
    if (error.response?.status === 401 && getToken()) setToken(null);
    return Promise.reject(error);
  },
);

/** Retire les filtres vides pour garder des URL propres. */
export function clean(params: Record<string, unknown> = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined && v !== false));
}

type ApiErrorBody = { message?: string; errors?: Record<string, string[]> };

export function fieldErrors(error: unknown): Record<string, string> {
  const errors = (error as AxiosError<ApiErrorBody>)?.response?.data?.errors ?? {};
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
}

export function errorMessage(error: unknown): string {
  const e = error as AxiosError<ApiErrorBody>;
  if (!e?.isAxiosError) return error instanceof Error ? error.message : "Une erreur est survenue.";
  if (!e.response) return "Le serveur ne répond pas. Vérifiez que le backend tourne sur le port 8001.";
  const data = e.response.data;
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
  if (e.response.status === 403) return data?.message && data.message !== "This action is unauthorized." ? data.message : "Vous n’avez pas la permission d’effectuer cette action.";
  if (e.response.status === 404) return "Élément introuvable.";
  if (e.response.status === 429) return data?.message ?? "Trop de tentatives, réessayez dans un instant.";
  return first ?? data?.message ?? "Une erreur est survenue.";
}
