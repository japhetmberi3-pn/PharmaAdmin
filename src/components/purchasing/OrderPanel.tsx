"use client";

import { useState } from "react";
import { PackageCheck, Pencil, Send } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Field, Loading, Modal, StatusBadge, Table } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi } from "@/lib/officine";
import { INVOICE_STATUS, PURCHASE_STATUS, remaining, type PurchaseOrder } from "@/lib/purchasing";
import { OrderForm } from "./OrderForm";

/** Détail d'une commande fournisseur : lignes, livraisons, factures et actions. */
export function OrderPanel({ shopId, id, manage, onClose }: { shopId: number; id: number; manage: boolean; onClose: () => void }) {
  const { data, error, isPending } = useApi<{ order: PurchaseOrder }>(officineApi(shopId, `/purchase-orders/${id}`));
  const [dialog, setDialog] = useState<null | "edit" | "receive" | "cancel" | "close">(null);
  const send = useAction("post", officineApi(shopId, `/purchase-orders/${id}/send`));
  const cancel = useAction<{ reason: string }>("post", officineApi(shopId, `/purchase-orders/${id}/cancel`));
  const close = useAction<{ reason: string }>("post", officineApi(shopId, `/purchase-orders/${id}/close`));
  const o = data?.order;

  if (dialog === "edit" && o) return <OrderForm shopId={shopId} order={o} onClose={() => setDialog(null)} />;
  if (dialog === "receive" && o) return <ReceiveForm shopId={shopId} order={o} onClose={() => setDialog(null)} />;

  return (
    <Modal title={o ? `Commande ${o.reference}` : "Commande"} onClose={onClose} wide>
      {isPending ? (
        <Loading />
      ) : error || !o ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="text-sm">
              <p className="font-medium">{o.supplier?.name}</p>
              <p className="text-xs text-muted">
                {[o.supplier?.contact_name, o.supplier?.phone, o.supplier?.email].filter(Boolean).join(" · ") || "Coordonnées non renseignées"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Créée le {date(o.created_at)} par {o.created_by}
                {o.ordered_at && ` · envoyée le ${date(o.ordered_at)}`}
                {o.expected_at && ` · livraison prévue le ${date(o.expected_at)}`}
              </p>
            </div>
            <StatusBadge map={PURCHASE_STATUS} value={o.status} />
          </div>

          {o.status === "cancelled" && <Alert tone="info">Annulée le {date(o.cancelled_at)} : {o.cancel_reason}</Alert>}
          {o.notes && <p className="rounded-md bg-chip px-3 py-2 text-sm">{o.notes}</p>}

          <div className="overflow-hidden rounded-md border border-line">
            <Table head={["Produit", "Commandé", "Reçu", "Prix d’achat", "Montant"]}>
              {o.items.map((i) => (
                <tr key={i.id}>
                  <td className="td">{i.product?.name ?? `Produit #${i.product_id}`}</td>
                  <td className="td text-sm">{i.quantity}</td>
                  <td className="td text-sm">
                    {i.received_quantity}
                    {o.status !== "draft" && o.status !== "cancelled" && remaining(i) > 0 && <span className="ml-1 text-xs text-amber-700">(reste {remaining(i)})</span>}
                  </td>
                  <td className="td text-sm whitespace-nowrap">{fcfa(i.unit_cost)}</td>
                  <td className="td text-sm whitespace-nowrap">{fcfa(i.quantity * i.unit_cost)}</td>
                </tr>
              ))}
              <tr>
                <td className="td font-medium" colSpan={4}>Total</td>
                <td className="td font-semibold whitespace-nowrap">{fcfa(o.total)}</td>
              </tr>
            </Table>
          </div>

          {o.deliveries.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Livraisons reçues</h3>
              <ul className="space-y-2">
                {o.deliveries.map((d) => (
                  <li key={d.id} className="rounded-md border border-line px-3 py-2 text-sm">
                    <p className="font-medium">
                      {date(d.delivered_at)} {d.delivery_note && <span className="font-mono text-xs text-muted">· BL {d.delivery_note}</span>} <span className="text-xs text-muted">· reçu par {d.received_by}</span>
                    </p>
                    <p className="text-xs text-muted">
                      {d.items.map((it) => `${o.items.find((x) => x.id === it.purchase_order_item_id)?.product?.name ?? "Produit"} × ${it.quantity} (lot ${it.lot_number}, péremption ${date(it.expiry_date)})`).join(" ; ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {o.invoices.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Factures</h3>
              <ul className="space-y-1 text-sm">
                {o.invoices.map((i) => (
                  <li key={i.id} className="flex items-center gap-2">
                    <span className="font-mono">{i.number}</span> · {fcfa(i.amount)} <StatusBadge map={INVOICE_STATUS} value={i.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {manage && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              {(o.status === "draft" || (o.status === "ordered" && o.deliveries.length === 0)) && (
                <button type="button" className="btn btn-ghost text-red-700" onClick={() => setDialog("cancel")}>Annuler la commande</button>
              )}
              {o.status === "partial" && (
                <button type="button" className="btn" onClick={() => setDialog("close")}>Solder (le reste ne sera pas livré)</button>
              )}
              {o.status === "draft" && (
                <>
                  <button type="button" className="btn" onClick={() => setDialog("edit")}><Pencil size={15} /> Modifier</button>
                  <button type="button" className="btn btn-primary" onClick={() => send.mutate({})} disabled={send.isPending}><Send size={15} /> Marquer envoyée</button>
                </>
              )}
              {(o.status === "ordered" || o.status === "partial") && (
                <button type="button" className="btn btn-primary" onClick={() => setDialog("receive")}><PackageCheck size={15} /> Réceptionner une livraison</button>
              )}
            </div>
          )}
        </div>
      )}
      {dialog === "cancel" && (
        <ReasonDialog title="Annuler la commande" description="La commande restera dans l’historique avec le motif." confirmLabel="Annuler la commande" danger minLength={3} onConfirm={(reason) => cancel.mutateAsync({ reason })} onClose={() => setDialog(null)} />
      )}
      {dialog === "close" && (
        <ReasonDialog title="Solder la commande" description="Les quantités non livrées ne seront plus attendues." confirmLabel="Solder" minLength={3} onConfirm={(reason) => close.mutateAsync({ reason })} onClose={() => setDialog(null)} />
      )}
    </Modal>
  );
}

type Line = { item_id: number; name: string; left: number; quantity: string; lot_number: string; expiry_date: string };

/** Réception d'une livraison : quantité, lot et péremption par produit → entrée en stock. */
function ReceiveForm({ shopId, order, onClose }: { shopId: number; order: PurchaseOrder; onClose: () => void }) {
  const [lines, setLines] = useState<Line[]>(
    order.items.filter((i) => remaining(i) > 0).map((i) => ({ item_id: i.id, name: i.product?.name ?? `Produit #${i.product_id}`, left: remaining(i), quantity: String(remaining(i)), lot_number: "", expiry_date: "" })),
  );
  const [meta, setMeta] = useState({ delivered_at: new Date().toISOString().slice(0, 10), delivery_note: "", note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", officineApi(shopId, `/purchase-orders/${order.id}/receive`));
  const set = (k: number, patch: Partial<Line>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...patch } : l)));
  const sent = lines.map((l, k) => ({ ...l, k })).filter((l) => Number(l.quantity) > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    if (!sent.length) return setError("Indiquez au moins une quantité reçue.");
    try {
      await save.mutateAsync({
        delivered_at: meta.delivered_at,
        delivery_note: meta.delivery_note || null,
        note: meta.note || null,
        items: sent.map((l) => ({ item_id: l.item_id, quantity: Number(l.quantity), lot_number: l.lot_number.trim(), expiry_date: l.expiry_date })),
      });
      onClose();
    } catch (err) {
      // Les erreurs « items.N » visent les lignes envoyées : on les ramène aux lignes affichées.
      const raw = fieldErrors(err);
      setErrors(Object.fromEntries(Object.entries(raw).map(([key, v]) => {
        const m = /^items\.(\d+)\.(.+)$/.exec(key);
        return m ? [`${sent[Number(m[1])]?.k}.${m[2]}`, v] : [key, v];
      })));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={`Réception · ${order.reference}`} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date de livraison" error={errors.delivered_at}>
            <input className="input" type="date" value={meta.delivered_at} onChange={(e) => setMeta({ ...meta, delivered_at: e.target.value })} required />
          </Field>
          <Field label="N° du bon de livraison" error={errors.delivery_note}>
            <input className="input font-mono" value={meta.delivery_note} onChange={(e) => setMeta({ ...meta, delivery_note: e.target.value })} maxLength={60} />
          </Field>
        </div>
        <p className="text-xs text-muted">Mettez 0 pour un produit non livré cette fois. Chaque produit reçu crée un lot (n° et péremption) et augmente le stock.</p>
        <div className="space-y-3">
          {lines.map((l, k) => (
            <div key={l.item_id} className="rounded-md border border-line p-3">
              <p className="mb-2 text-sm font-medium">
                {l.name} <Badge>reste {l.left}</Badge>
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Quantité reçue" error={errors[`${k}.quantity`]}>
                  <input className="input" type="number" min={0} max={l.left} value={l.quantity} onChange={(e) => set(k, { quantity: e.target.value })} />
                </Field>
                <Field label="N° de lot" error={errors[`${k}.lot_number`]}>
                  <input className="input font-mono" value={l.lot_number} onChange={(e) => set(k, { lot_number: e.target.value })} required={Number(l.quantity) > 0} maxLength={60} />
                </Field>
                <Field label="Péremption" error={errors[`${k}.expiry_date`]}>
                  <input className="input" type="date" value={l.expiry_date} onChange={(e) => set(k, { expiry_date: e.target.value })} required={Number(l.quantity) > 0} />
                </Field>
              </div>
            </div>
          ))}
        </div>
        <Field label="Remarque (colis abîmé, produit manquant…)" error={errors.note}>
          <input className="input" value={meta.note} onChange={(e) => setMeta({ ...meta, note: e.target.value })} maxLength={255} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            <PackageCheck size={15} /> {save.isPending ? "Enregistrement…" : `Entrer en stock (${sent.reduce((s, l) => s + Number(l.quantity), 0)} unités)`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
