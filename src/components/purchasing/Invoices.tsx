"use client";

import { useState } from "react";
import { Banknote, Plus, XCircle } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, Pagination, Select, StatusBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi } from "@/lib/officine";
import { INVOICE_STATUS, leftToPay, type PurchaseOrderRow, type Supplier, type SupplierInvoice } from "@/lib/purchasing";
import type { Paginated } from "@/lib/types";

const today = () => new Date().toISOString().slice(0, 10);

export function Invoices({ shopId, manage }: { shopId: number; manage: boolean }) {
  const [filters, setFilters] = useState({ status: "open", page: 1 });
  const list = useApi<Paginated<SupplierInvoice>>(officineApi(shopId, "/supplier-invoices"), { ...filters, status: filters.status === "all" ? "" : filters.status });
  const [dialog, setDialog] = useState<null | { kind: "new" } | { kind: "pay" | "cancel"; invoice: SupplierInvoice }>(null);
  const cancel = useAction<{ reason: string }>("post", officineApi(shopId, `/supplier-invoices/${dialog && dialog.kind !== "new" ? dialog.invoice.id : 0}/cancel`));

  return (
    <Card padded={false}>
      <div className="border-b border-line p-4">
        <Toolbar>
          <Select label="Statut" value={filters.status} onChange={(status) => setFilters({ status, page: 1 })} options={[["open", "À payer"], ["overdue", "Échues"], ["paid", "Payées"], ["cancelled", "Annulées"], ["all", "Toutes"]]} />
          {manage && (
            <button type="button" className="btn ml-auto" onClick={() => setDialog({ kind: "new" })}>
              <Plus size={16} /> Enregistrer une facture
            </button>
          )}
        </Toolbar>
      </div>
      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <div className="p-5"><Alert>{errorMessage(list.error)}</Alert></div>
      ) : !list.data?.data.length ? (
        <Empty title="Aucune facture">Enregistrez ici les factures de vos fournisseurs pour suivre ce qui reste à payer.</Empty>
      ) : (
        <>
          <Table head={["Facture", "Fournisseur", "Date", "Échéance", "Montant", "Reste à payer", "Statut", ""]} busy={list.isFetching}>
            {list.data.data.map((i) => (
              <tr key={i.id}>
                <td className="td">
                  <span className="font-mono text-sm font-medium">{i.number}</span>
                  {i.order && <p className="font-mono text-xs text-muted">{i.order.reference}</p>}
                </td>
                <td className="td">{i.supplier?.name ?? "—"}</td>
                <td className="td text-sm whitespace-nowrap">{date(i.invoice_date)}</td>
                <td className="td text-sm whitespace-nowrap">{i.due_date ? date(i.due_date) : "—"} {i.overdue && <Badge tone="red">Échue</Badge>}</td>
                <td className="td text-sm whitespace-nowrap">{fcfa(i.amount)}</td>
                <td className="td text-sm whitespace-nowrap">
                  {i.status === "cancelled" ? "—" : leftToPay(i) ? <span className="font-medium">{fcfa(leftToPay(i))}</span> : "Soldée"}
                  {i.payments.length > 0 && (
                    <p className="text-[11px] text-muted" title={i.payments.map((p) => `${date(p.date)} : ${fcfa(p.amount)} (${p.account ?? "?"}) par ${p.recorded_by}`).join("\n")}>
                      {i.payments.length} règlement{i.payments.length > 1 ? "s" : ""}
                    </p>
                  )}
                </td>
                <td className="td"><StatusBadge map={INVOICE_STATUS} value={i.status} /></td>
                <td className="td">
                  {manage && (i.status === "unpaid" || i.status === "partial") && (
                    <div className="flex justify-end gap-1">
                      <button type="button" className="btn h-8 px-2.5 text-xs" onClick={() => setDialog({ kind: "pay", invoice: i })}>
                        <Banknote size={14} /> Régler
                      </button>
                      {i.paid_amount === 0 && (
                        <button type="button" className="btn btn-ghost size-8 px-0 text-red-700" onClick={() => setDialog({ kind: "cancel", invoice: i })} title="Annuler la facture" aria-label="Annuler la facture">
                          <XCircle size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pagination page={list.data.current_page} lastPage={list.data.last_page} total={list.data.total} from={list.data.from} to={list.data.to} onPage={(page) => setFilters({ ...filters, page })} />
        </>
      )}
      {dialog?.kind === "new" && <InvoiceForm shopId={shopId} onClose={() => setDialog(null)} />}
      {dialog?.kind === "pay" && <PayForm shopId={shopId} invoice={dialog.invoice} onClose={() => setDialog(null)} />}
      {dialog?.kind === "cancel" && (
        <ReasonDialog title={`Annuler la facture ${dialog.invoice.number}`} description="Par exemple une facture saisie deux fois ou remplacée par un avoir." confirmLabel="Annuler la facture" danger minLength={3} onConfirm={(reason) => cancel.mutateAsync({ reason })} onClose={() => setDialog(null)} />
      )}
    </Card>
  );
}

function InvoiceForm({ shopId, onClose }: { shopId: number; onClose: () => void }) {
  const suppliers = useApi<{ suppliers: Supplier[] }>(officineApi(shopId, "/suppliers"), { active: "all" });
  const [f, setF] = useState({ supplier_id: "", purchase_order_id: "", number: "", invoice_date: today(), due_date: "", amount: "", note: "" });
  const orders = useApi<Paginated<PurchaseOrderRow>>(f.supplier_id ? officineApi(shopId, "/purchase-orders") : null, { supplier_id: f.supplier_id, per_page: 50 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", officineApi(shopId, "/supplier-invoices"));
  const supplier = suppliers.data?.suppliers.find((s) => String(s.id) === f.supplier_id);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({
        supplier_id: Number(f.supplier_id),
        purchase_order_id: f.purchase_order_id ? Number(f.purchase_order_id) : null,
        number: f.number.trim(),
        invoice_date: f.invoice_date,
        due_date: f.due_date || null,
        amount: Number(f.amount),
        note: f.note || null,
      });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Enregistrer une facture fournisseur" onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fournisseur" error={errors.supplier_id}>
            <select className="select w-full" value={f.supplier_id} onChange={(e) => setF({ ...f, supplier_id: e.target.value, purchase_order_id: "" })} required>
              <option value="">Choisir…</option>
              {suppliers.data?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Commande concernée (facultatif)" error={errors.purchase_order_id}>
            <select className="select w-full" value={f.purchase_order_id} onChange={set("purchase_order_id")} disabled={!f.supplier_id}>
              <option value="">Aucune</option>
              {orders.data?.data.filter((o) => o.status !== "draft" && o.status !== "cancelled").map((o) => (
                <option key={o.id} value={o.id}>{o.reference} · {fcfa(o.total)}</option>
              ))}
            </select>
          </Field>
          <Field label="N° de facture" error={errors.number}>
            <input className="input font-mono" value={f.number} onChange={set("number")} required maxLength={60} />
          </Field>
          <Field label="Montant (FCFA)" error={errors.amount}>
            <input className="input" type="number" min={1} value={f.amount} onChange={set("amount")} required />
          </Field>
          <Field label="Date de la facture" error={errors.invoice_date}>
            <input className="input" type="date" value={f.invoice_date} max={today()} onChange={set("invoice_date")} required />
          </Field>
          <Field label="Échéance" error={errors.due_date} hint={!f.due_date && supplier?.payment_terms_days != null ? `Vide : ${supplier.payment_terms_days} jours après la facture (délai du fournisseur).` : undefined}>
            <input className="input" type="date" value={f.due_date} min={f.invoice_date} onChange={set("due_date")} />
          </Field>
        </div>
        <Field label="Note" error={errors.note}>
          <input className="input" value={f.note} onChange={set("note")} maxLength={255} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending ? "Enregistrement…" : "Enregistrer la facture"}</button>
        </div>
      </form>
    </Modal>
  );
}

function PayForm({ shopId, invoice, onClose }: { shopId: number; invoice: SupplierInvoice; onClose: () => void }) {
  const accounts = useApi<{ accounts: { id: number; name: string; type: string }[] }>(officineApi(shopId, "/supplier-invoices/accounts"));
  const [f, setF] = useState({ date: today(), amount: String(leftToPay(invoice)), accounting_account_id: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const pay = useAction<Record<string, unknown>>("post", officineApi(shopId, `/supplier-invoices/${invoice.id}/payments`));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await pay.mutateAsync({ date: f.date, amount: Number(f.amount), accounting_account_id: Number(f.accounting_account_id) });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={`Régler la facture ${invoice.number}`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <p className="text-sm text-muted">
          {invoice.supplier?.name} · reste à payer <strong className="text-ink">{fcfa(leftToPay(invoice))}</strong>. Le règlement sera ajouté aux dépenses de la comptabilité (catégorie « Achats »).
        </p>
        <Field label="Montant payé (FCFA)" error={errors.amount}>
          <input className="input" type="number" min={1} max={leftToPay(invoice)} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
        </Field>
        <Field label="Payé depuis" error={errors.accounting_account_id}>
          <select className="select w-full" value={f.accounting_account_id} onChange={(e) => setF({ ...f, accounting_account_id: e.target.value })} required>
            <option value="">Choisir…</option>
            {accounts.data?.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Date du paiement" error={errors.date}>
          <input className="input" type="date" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={pay.isPending}><Banknote size={15} /> {pay.isPending ? "Enregistrement…" : "Enregistrer le règlement"}</button>
        </div>
      </form>
    </Modal>
  );
}
