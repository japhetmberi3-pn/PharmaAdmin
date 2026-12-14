import { api } from "./api";

/**
 * Alertes sur l'appareil (Web Push) pour le back-office : même fonctionnement que le site,
 * avec les abonnements rattachés au compte du membre de l'équipe ou de l'officine.
 */

export type PushState = "unsupported" | "denied" | "unavailable" | "off" | "on";

export const PUSH_HINT: Record<Exclude<PushState, "on" | "off">, string> = {
  unsupported: "Ce navigateur ne reçoit pas les alertes. Utilisez Chrome, Edge ou Firefox à jour.",
  denied: "Les alertes sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur (icône à gauche de l’adresse), puis rechargez la page.",
  unavailable: "Les alertes sur l’appareil ne sont pas encore activées sur le serveur.",
};

export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navigateur";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} sur ${os}` : browser;
}

function supported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

const registration = () => navigator.serviceWorker.register("/sw.js", { scope: "/" });

async function serverKey(): Promise<string | null> {
  const r = await api.get<{ public_key: string | null; enabled: boolean }>("/me/push/key");
  return r.data.enabled && r.data.public_key ? r.data.public_key : null;
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const key = await serverKey().catch(() => null);
  if (!key) return "unavailable";
  const sub = await (await registration()).pushManager.getSubscription();
  if (!sub) return "off";
  // Réenvoi : rattache l'appareil au compte connecté (changement de compte sur le même poste).
  await api.post("/me/push/subscribe", { ...sub.toJSON(), device: deviceLabel(navigator.userAgent) }).catch(() => {});
  return "on";
}

export async function enablePush(): Promise<PushState> {
  if (!supported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const key = await serverKey();
  if (!key) return "unavailable";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
  await api.post("/me/push/subscribe", { ...sub.toJSON(), device: deviceLabel(navigator.userAgent) });
  return "on";
}

export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api.delete("/me/push/subscribe", { data: { endpoint: sub.endpoint } }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

export async function sendTestPush(): Promise<void> {
  await api.post("/me/push/test");
}

/** Notification du back-office (GET /me/notifications). */
export type StaffNotification = { id: number; type: string; title: string; message: string; url: string | null; read_at: string | null; created_at: string };

/** Lien interne seulement (jamais d'adresse extérieure). */
export function notifLink(url: string | null | undefined): string | null {
  return typeof url === "string" && /^\/(?![/\\])/.test(url) ? url : null;
}

/** Compteur de la cloche : « 9+ » au-delà de 9. */
export const badgeCount = (n: number) => (n > 9 ? "9+" : String(n));
