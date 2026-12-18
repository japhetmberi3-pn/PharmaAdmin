import type { Tone } from "@/components/ui";

export type Stage = "nouveau" | "contacte" | "presentation" | "negociation" | "accepte" | "actif" | "arrete";

export type CrmOptions = {
  stages: Record<Stage, string>;
  sources: Record<string, string>;
  activity_types: Record<string, string>;
  outcomes: Record<string, string>;
  followup_types: Record<string, string>;
  staff: { id: number; name: string }[];
  whatsapp_templates: { key: string; label: string; text: string }[];
};

export type CrmRow = {
  id: number;
  shop_id: number | null;
  name: string;
  stage: Stage;
  stage_changed_at: string | null;
  contact_name: string | null;
  phone: string | null;
  phone_e164: string | null;
  city: string | null;
  last_contact_at: string | null;
  unanswered_count: number;
  health: Health | null;
  activity_at: string | null;
  owner: { id: number; name: string } | null;
  next_followup_at: string | null;
};

export type CrmAccount = CrmRow & {
  contact_role: string | null;
  phone2: string | null;
  email: string | null;
  address: string | null;
  neighborhood: string | null;
  source: string | null;
  observations: string | null;
  closed_reason: string | null;
  created_at: string;
  archived_at: string | null;
  integrated_at: string | null;
};

export type Followup = { id: number; type: string; due_at: string; note: string | null; status: "pending" | "done" | "cancelled"; done_at: string | null; result: string | null; assignee: { id: number; name: string } | null };

export type Activity = {
  id: number;
  type: string;
  outcome: string | null;
  body: string | null;
  meta: { from?: Stage; to?: Stage; sent?: boolean } | null;
  occurred_at: string;
  staff_name: string | null;
  call: { id: number; direction: "inbound" | "outbound"; status: CallStatus; duration: number | null } | null;
};

export type CallStatus = "ringing" | "answered" | "completed" | "missed" | "voicemail" | "no_answer";

export type CallRow = {
  id: number;
  source?: "ringover" | "pbx" | "phone";
  direction: "inbound" | "outbound";
  status: CallStatus;
  contact_number: string | null;
  contact_display: string | null;
  contact_label: string | null;
  shop_id: number | null;
  user_id: number | null;
  crm_account_id: number | null;
  started_at: string | null;
  duration: number | null;
  report: string | null;
  outcome: string | null;
  handled_at: string | null;
  staff: string | null;
};

/** Santé d'une pharmacie partenaire, calculée chaque nuit d'après son activité sur la plateforme. */
export type Health = "actif" | "en_baisse" | "inactif";
export const HEALTH: Record<Health, [string, Tone]> = { actif: ["Active", "green"], en_baisse: ["En baisse", "amber"], inactif: ["Inactive", "red"] };

export type PartnerActivity = {
  activity_at: string | null;
  orders_30d: number;
  orders_prev_30d: number;
  last_order_at: string | null;
  last_sale_at: string | null;
  last_stock_at: string | null;
  last_seen_at: string | null;
};

export const STAGES: Record<Stage, [string, Tone]> = {
  nouveau: ["Nouveau prospect", "gray"],
  contacte: ["Premier contact effectué", "blue"],
  presentation: ["Présentation de PharmaConnect", "blue"],
  negociation: ["Négociation en cours", "amber"],
  accepte: ["Partenariat accepté", "lime"],
  actif: ["Partenaire actif", "green"],
  arrete: ["Partenariat suspendu ou abandonné", "red"],
};

export const CALL_STATUS: Record<CallStatus, [string, Tone]> = {
  ringing: ["Sonne", "amber"],
  answered: ["En cours", "blue"],
  completed: ["Abouti", "green"],
  missed: ["Manqué", "red"],
  voicemail: ["Message vocal", "red"],
  no_answer: ["Sans réponse", "gray"],
};

export const OUTCOME_TONE: Record<string, Tone> = { joint: "blue", interesse: "green", a_rappeler: "amber", pas_interesse: "red", sans_reponse: "gray" };

/** « 1 min 35 s » */
export function duration(seconds: number | null | undefined) {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m} min${s ? ` ${String(s).padStart(2, "0")} s` : ""}` : `${s} s`;
}

/** Valeur d'un champ datetime-local dans le fuseau du navigateur. */
export function localInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Prochain jour ouvré à 9 h, dans `days` jours au moins (samedi compris : les pharmacies sont ouvertes). */
export function inDays(days: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  d.setHours(9, 0, 0, 0);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d;
}

export const isLate = (iso: string | null | undefined, now = Date.now()) => !!iso && new Date(iso).getTime() < now;
