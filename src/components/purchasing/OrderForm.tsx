"use client";

import { useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { Alert, Field, Modal } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi } from "@/lib/officine";
import { cleanLines, draftTotal, type DraftLine, type PurchaseOrder, type Supplier } from "@/lib/purchasing";
import type { OfficineProduct, Paginated } from "@/lib/types";

const empty: DraftLine = { product_id: "", quantity: "", unit_cost: "" };

/** Nouveau bon de commande, ou modification d'un brouillon. */
export function OrderForm({ shopId, order, onClose }: { shopId: number; order?: PurchaseOrder; onClose: () => void }) {
  const suppliers = useApi<{ suppliers: Supplier[] }>(officineApi(shopId, "/suppliers"), { active: "1" });
  const products = useApi<Paginated<OfficineProduct>>(officineApi(shopId, "/products"), { per_page: 100 });
  const [f, setF] = useState({ supplier_id: order?.supplier?.id.toString() ?? "", expected_at: order?.expected_at ?? "", notes: order?.notes ?? "" });
  const [lines, setLines] = useState<DraftLine[]>(order ? order.items.map((i) => ({ product_id: String(i.product_id), quantity: String(i.quantity), unit_cost: String(i.unit_cost) })) : [{ ...empty }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>(order ? "patch" : "post", officineApi(shopId, order ? `/purchase-orders/${order.id}` : "/purchase-orders"));
  const total = draftTotal(lines);
  const setLine = (k: number, patch: Partial<DraftLine>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...patch } : l)));

  const submit = async (send: boolean) => {
    setErrors({});
    setError(null);
    const items = cleanLines(lines);
    if (!f.supplier_id) return setErrors({ supplier_id: "Choisissez un fournisseur." });
    if (!items.length) return setError("Ajoutez au moins un produit avec sa quantité et son prix d’achat.");
    try {
      await save.mutateAsync({ supplier_id: Number(f.supplier_id), expected_at: f.expected_at || null, notes: f.notes || null, items, send });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={order ? `Modifier le brouillon ${order.reference}` : "Nouvelle commande fournisseur"} onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); submit(true); }} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fournisseur" error={errors.supplier_id} hint={suppliers.data && !suppliers.data.suppliers.length ? "Ajoutez d’abord un fournisseur (onglet Fournisseurs)." : undefined}>
            <select className="select w-full" value={f.supplier_id} onChange={(e) => setF({ ...f, supplier_id: e.target.value })} required>
              <option value="">Choisir…</option>
              {suppliers.data?.suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Livraison prévue le" error={errors.expected_at}>
            <input className="input" type="date" value={f.expected_at} onChange={(e) => setF({ ...f, expected_at: e.target.value })} />
          </Field>
        </div>

        <div>
          <div className="mb-2 grid grid-cols-[1fr_90px_120px_110px_36px] gap-2 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
            <span>Produit</span><span>Quantité</span><span>Prix d’achat</span><span className="text-right">Montant</span><span />
          </div>
          <div className="space-y-2">
            {lines.map((l, k) => {
              const p = products.data?.data.find((x) => String(x.id) === l.product_id);
              const amount = Number(l.quantity) > 0 && Number(l.unit_cost) >= 0 ? Math.round(Number(l.quantity)) * Math.round(Number(l.unit_cost)) : 0;
              return (
                <div key={k} className="grid grid-cols-[1fr_90px_120px_110px_36px] items-start gap-2">
                  <div>
                    <select className="select w-full" value={l.product_id} onChange={(e) => setLine(k, { product_id: e.target.value })} aria-label={`Produit ligne ${k + 1}`}>
                      <option value="">Choisir…</option>
                      {products.data?.data.map((x) => (
                        <option key={x.id} value={x.id}>{x.name}</option>
                      ))}
                    </select>
                    {p && <p className="mt-0.5 text-[11px] text-muted">En stock : {p.stock} · vendu {fcfa(Number(p.price))}</p>}
                    {errors[`items.${k}.product_id`] && <p className="mt-0.5 text-[11px] text-red-700">{errors[`items.${k}.product_id`]}</p>}
                  </div>
                  <input className="input" type="number" min={1} value={l.quantity} onChange={(e) => setLine(k, { quantity: e.target.value })} aria-label={`Quantité ligne ${k + 1}`} />
                  <input className="input" type="number" min={0} value={l.unit_cost} onChange={(e) => setLine(k, { unit_cost: e.target.value })} aria-label={`Prix d’achat ligne ${k + 1}`} placeholder="FCFA" />
                  <span className="pt-2 text-right text-sm whitespace-nowrap">{amount ? fcfa(amount) : "—"}</span>
                  <button type="button" className="btn btn-ghost size-9 px-0" onClick={() => setLines(lines.length > 1 ? lines.filter((_, i) => i !== k) : [{ ...empty }])} aria-label={`Retirer la ligne ${k + 1}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button type="button" className="btn btn-ghost" onClick={() => setLines([...lines, { ...empty }])}>
              <Plus size={15} /> Ajouter un produit
            </button>
            <span className="text-sm">Total : <strong>{fcfa(total)}</strong></span>
          </div>
        </div>

        <Field label="Notes pour le fournisseur ou l’équipe" error={errors.notes}>
          <textarea className="input min-h-[60px]" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={500} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="button" className="btn" onClick={() => submit(false)} disabled={save.isPending}>Enregistrer le brouillon</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            <Send size={15} /> {save.isPending ? "Enregistrement…" : "Enregistrer et marquer envoyée"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
