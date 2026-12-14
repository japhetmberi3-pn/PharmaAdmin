"use client";

import { api } from "./api";

/* Caisse et vente au comptoir (§10) : types de l'API /officine/{shop}/cash. */

export type CashMethod = { value: string; label: string; needs_reference: boolean };

export type CashSession = {
  id: number;
  open: boolean;
  opened_at: string;
  opened_by: string;
  opening_float: number;
  opening_note: string | null;
  closed_at: string | null;
  closed_by: string | null;
  counted_cash: number | null;
  difference: number | null;
  closing_note: string | null;
  expected_cash: number;
  sales_count: number;
  sales_total: number;
  cancelled_count: number;
  by_method: { method: string; label: string; count: number; total: number }[];
  movements: { id: number; type: "in" | "out"; amount: number; reason: string; actor_name: string; created_at: string }[];
};

export type CashState = {
  shop: { id: number; name: string; active: boolean };
  session: CashSession | null;
  methods: CashMethod[];
};

export type PosProduct = {
  id: number;
  name: string;
  dci: string | null;
  dosage: string | null;
  form: string | null;
  barcode: string | null;
  price: number;
  stock: number;
  prescription_required: boolean;
};

export type Sale = {
  id: number;
  number: string;
  total: number;
  items_count: number;
  payment_method: string;
  payment_label: string;
  amount_received: number | null;
  change_given: number;
  payment_reference: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  prescription_checked: boolean;
  prescription_ref: string | null;
  seller_name: string;
  status: "completed" | "cancelled";
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  created_at: string;
  cash_session_id: number;
  items: { product_id: number | null; name: string; unit_price: number; quantity: number; line_total: number }[] | null;
};

export type DayReport = {
  date: string;
  shop: { id: number; name: string };
  sales_count: number;
  sales_total: number;
  average_basket: number;
  items_sold: number;
  cancelled_count: number;
  cancelled_total: number;
  by_method: { method: string; label: string; count: number; total: number }[];
  by_hour: { hour: number; count: number; total: number }[];
  top_products: { name: string; quantity: number; amount: number }[];
  sessions: CashSession[];
};

export const SALE_STATUS: Record<string, [string, "green" | "red"]> = {
  completed: ["Payée", "green"],
  cancelled: ["Annulée", "red"],
};

/** Date du jour au format AAAA-MM-JJ (heure locale). */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Ouvre un PDF de l'API (reçu) dans un nouvel onglet. L'onglet est ouvert tout de suite
 * (sinon le navigateur le bloque après l'attente), puis reçoit le document.
 */
export async function openPdf(path: string) {
  const tab = window.open("", "_blank");
  try {
    const res = await api.get(path, { responseType: "blob" });
    const url = URL.createObjectURL(res.data as Blob);
    if (tab) tab.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    tab?.close();
    throw e;
  }
}

/** Télécharge un PDF de l'API (rapport du jour). */
export async function downloadPdf(path: string, params: Record<string, string>, filename: string) {
  const res = await api.get(path, { params, responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
