/** Fournisseurs et approvisionnements de l'officine (types, libellés et calculs partagés). */

export type Supplier = {
  id: number;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  payment_terms_days: number | null;
  notes: string | null;
  active: boolean;
  orders_count?: number;
  purchased?: number;
  balance?: number;
};

export type PurchaseOrderRow = {
  id: number;
  reference: string;
  status: PurchaseStatus;
  total: number;
  items_count: number;
  expected_at: string | null;
  ordered_at: string | null;
  received_at: string | null;
  created_at: string;
  created_by: string;
  late: boolean;
  supplier: { id: number; name: string } | null;
};

export type PurchaseOrderItem = { id: number; product_id: number; quantity: number; received_quantity: number; unit_cost: number; product: { id: number; name: string; stock: number } | null };

export type PurchaseOrder = Omit<PurchaseOrderRow, "items_count" | "late" | "supplier"> & {
  notes: string | null;
  cancel_reason: string | null;
  cancelled_at: string | null;
  supplier: { id: number; name: string; phone: string | null; email: string | null; contact_name: string | null } | null;
  items: PurchaseOrderItem[];
  deliveries: { id: number; delivered_at: string; delivery_note: string | null; note: string | null; received_by: string; items: { purchase_order_item_id: number; quantity: number; lot_number: string; expiry_date: string }[] }[];
  invoices: { id: number; number: string; amount: number; paid_amount: number; status: InvoiceStatus }[];
};

export type SupplierInvoice = {
  id: number;
  number: string;
  amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  invoice_date: string;
  due_date: string | null;
  overdue: boolean;
  note: string | null;
  recorded_by: string;
  cancel_reason: string | null;
  supplier: { id: number; name: string } | null;
  order: { id: number; reference: string } | null;
  payments: { id: number; date: string; amount: number; account: string | null; recorded_by: string }[];
};

export type PurchasingSummary = {
  suppliers: number;
  orders_draft: number;
  orders_waiting: number;
  orders_late: number;
  to_pay: number;
  overdue: number;
  overdue_count: number;
  purchased_month: number;
};

export type PurchaseStatus = "draft" | "ordered" | "partial" | "received" | "cancelled";
export type InvoiceStatus = "unpaid" | "partial" | "paid" | "cancelled";

type Tone = "green" | "amber" | "red" | "blue" | "gray" | "lime";

export const PURCHASE_STATUS: Record<PurchaseStatus, [string, Tone]> = {
  draft: ["Brouillon", "gray"],
  ordered: ["Commandée", "blue"],
  partial: ["Reçue en partie", "amber"],
  received: ["Reçue", "green"],
  cancelled: ["Annulée", "red"],
};

export const INVOICE_STATUS: Record<InvoiceStatus, [string, Tone]> = {
  unpaid: ["À payer", "amber"],
  partial: ["Payée en partie", "blue"],
  paid: ["Payée", "green"],
  cancelled: ["Annulée", "gray"],
};

/** Ligne de commande en cours de saisie (valeurs du formulaire). */
export type DraftLine = { product_id: string; quantity: string; unit_cost: string };

/** Total d'une commande en cours de saisie (lignes incomplètes ignorées). */
export function draftTotal(lines: DraftLine[]): number {
  return lines.reduce((sum, l) => {
    const q = Number(l.quantity);
    const c = Number(l.unit_cost);
    return Number.isFinite(q) && Number.isFinite(c) && q > 0 && c >= 0 ? sum + Math.round(q) * Math.round(c) : sum;
  }, 0);
}

/** Lignes prêtes à envoyer : produit choisi, quantité ≥ 1, prix ≥ 0. Produits en double regroupés. */
export function cleanLines(lines: DraftLine[]): { product_id: number; quantity: number; unit_cost: number }[] {
  const byProduct = new Map<number, { product_id: number; quantity: number; unit_cost: number }>();
  for (const l of lines) {
    const id = Number(l.product_id);
    const q = Math.round(Number(l.quantity));
    const c = Math.round(Number(l.unit_cost));
    if (!id || !(q >= 1) || !(c >= 0)) continue;
    const prev = byProduct.get(id);
    byProduct.set(id, prev ? { ...prev, quantity: prev.quantity + q } : { product_id: id, quantity: q, unit_cost: c });
  }
  return [...byProduct.values()];
}

/** Quantité restant à recevoir sur une ligne. */
export const remaining = (i: Pick<PurchaseOrderItem, "quantity" | "received_quantity">) => Math.max(0, i.quantity - i.received_quantity);

/** Reste à payer d'une facture. */
export const leftToPay = (i: Pick<SupplierInvoice, "amount" | "paid_amount">) => Math.max(0, i.amount - i.paid_amount);
