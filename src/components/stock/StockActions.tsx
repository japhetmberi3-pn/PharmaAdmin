"use client";

import { useState } from "react";
import { ClipboardCheck, Minus, PackageMinus, PackagePlus, Plus } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Field, Modal } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi } from "@/lib/officine";
import type { Paginated } from "@/lib/types";

export type MoveType = "entree" | "sortie" | "inventaire";
export type StockTarget = { type: MoveType; shopId?: number; shopName?: string; productId?: number; productName?: string; stock?: number };

/** Les trois gestes du quotidien, dits simplement. */
const CHOICES: { type: MoveType; icon: typeof Plus; title: string; hint: string; button: string }[] = [
  { type: "entree", icon: PackagePlus, title: "J’ai reçu une livraison", hint: "J’ajoute des boîtes au stock.", button: "Ajouter au stock" },
  { type: "inventaire", icon: ClipboardCheck, title: "J’ai compté le rayon", hint: "Le stock prend le nombre que j’ai compté.", button: "Enregistrer mon comptage" },
  { type: "sortie", icon: PackageMinus, title: "Des boîtes sont sorties", hint: "Cassées, perdues, données… je dis pourquoi.", button: "Retirer du stock" },
];

const REASONS = ["Boîte cassée ou abîmée", "Produit périmé", "Perte ou vol", "Don", "Retour au fournisseur"];

type ProductRow = { id: number; name: string; dosage?: string | null; stock: number };

const plural = (n: number, word: string) => `${n} ${word}${Math.abs(n) > 1 ? "s" : ""}`;

/**
 * Mouvement de stock guidé, sans jargon : livraison reçue, comptage du rayon ou boîtes sorties.
 * Utilisé par la page Stocks (toutes les pharmacies) et par l'espace de chaque officine.
 */
export function StockMovementDialog({ target, pharmacies = [], onClose }: { target: StockTarget; pharmacies?: { id: number; name: string }[]; onClose: () => void }) {
  const [type, setType] = useState<MoveType>(target.type);
  const [shopId, setShopId] = useState(target.shopId ? String(target.shopId) : "");
  const [q, setQ] = useState("");
  const [productId, setProductId] = useState(target.productId ? String(target.productId) : "");
  const [qty, setQty] = useState(0);
  const [f, setF] = useState({ lot_number: "", expiry_date: "", supplier: "", note: "" });
  const [error, setError] = useState<unknown>(null);
  const fixedProduct = Boolean(target.productId);
  const products = useApi<Paginated<ProductRow>>(shopId && !fixedProduct ? officineApi(Number(shopId), "/products") : null, { q: q || undefined, status: "active", per_page: 50 });
  const save = useAction<Record<string, unknown>>("post", officineApi(Number(shopId || 0), "/stock/movements"));
  const errs = fieldErrors(error);
  const chosen = products.data?.data.find((p) => String(p.id) === productId);
  const productName = target.productName ?? (chosen ? `${chosen.name} ${chosen.dosage ?? ""}`.trim() : null);
  const shopName = target.shopName ?? pharmacies.find((p) => String(p.id) === shopId)?.name;
  const current = fixedProduct ? target.stock : chosen?.stock;
  const after = current === undefined ? null : type === "entree" ? current + qty : type === "sortie" ? current - qty : qty;
  const choice = CHOICES.find((c) => c.type === type)!;
  const ready = productId && (type === "inventaire" ? qty >= 0 : qty > 0) && (type !== "sortie" || f.note.trim().length >= 3) && (after === null || after >= 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({
        type,
        product_id: Number(productId),
        quantity: qty,
        note: f.note || null,
        ...(type === "entree" ? { lot_number: f.lot_number, expiry_date: f.expiry_date, supplier: f.supplier || null } : {}),
      });
      onClose();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Modal title={productName && fixedProduct ? `${productName}${shopName ? ` · ${shopName}` : ""}` : "Mettre à jour le stock"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium">1. Que s’est-il passé ?</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {CHOICES.map((c) => (
              <label key={c.type} className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm transition-colors ${type === c.type ? "border-brand bg-brand-soft/40" : "border-line hover:bg-paper"}`}>
                <input type="radio" name="type" className="sr-only" checked={type === c.type} onChange={() => setType(c.type)} />
                <c.icon size={22} className={type === c.type ? "text-brand" : "text-muted"} />
                <span>
                  <span className="block font-medium">{c.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">{c.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        {!fixedProduct && (
          <div>
            <p className="mb-2 text-sm font-medium">2. Quel produit ?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {!target.shopId && (
                <select className="select w-full" required value={shopId} onChange={(e) => { setShopId(e.target.value); setProductId(""); }} aria-label="Pharmacie">
                  <option value="">Choisir la pharmacie…</option>
                  {pharmacies.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
              <input className="input" placeholder="Tapez le nom du médicament…" value={q} onChange={(e) => setQ(e.target.value)} disabled={!shopId} />
              <select className="select w-full sm:col-span-2" required value={productId} onChange={(e) => setProductId(e.target.value)} disabled={!shopId} aria-label="Produit">
                <option value="">{shopId ? "Choisir le produit dans la liste…" : "Choisissez d’abord la pharmacie"}</option>
                {products.data?.data.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} {p.dosage ?? ""} — {plural(p.stock, "boîte")} en stock</option>
                ))}
              </select>
            </div>
            {errs.product_id && <p className="mt-1 text-xs text-red-700">{errs.product_id}</p>}
          </div>
        )}

        <div>
          <p className="mb-2 text-sm font-medium">{fixedProduct ? "2." : "3."} {type === "inventaire" ? "Combien de boîtes avez-vous comptées ?" : type === "entree" ? "Combien de boîtes avez-vous reçues ?" : "Combien de boîtes sont sorties ?"}</p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-md border border-line">
              <button type="button" className="grid size-11 place-items-center text-muted hover:text-ink" onClick={() => setQty(Math.max(0, qty - 1))} aria-label="Une boîte de moins"><Minus size={18} /></button>
              <input className="h-11 w-20 border-x border-line text-center text-lg font-semibold outline-none" inputMode="numeric" value={qty} onChange={(e) => setQty(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))} aria-label="Nombre de boîtes" />
              <button type="button" className="grid size-11 place-items-center text-muted hover:text-ink" onClick={() => setQty(qty + 1)} aria-label="Une boîte de plus"><Plus size={18} /></button>
            </div>
            <span className="text-sm text-muted">boîte{qty > 1 ? "s" : ""}</span>
            {[5, 10, 20, 50].map((n) => (
              <button key={n} type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setQty(type === "inventaire" ? n : qty + n)}>
                {type === "inventaire" ? n : `+${n}`}
              </button>
            ))}
          </div>
          {errs.quantity && <p className="mt-1 text-xs text-red-700">{errs.quantity}</p>}
        </div>

        {type === "entree" && (
          <div className="grid gap-4 rounded-md bg-paper p-4 sm:grid-cols-3">
            <Field label="Numéro de lot" error={errs.lot_number} hint="Inscrit sur la boîte (« LOT » ou « Lot n° »).">
              <input className="input" required value={f.lot_number} onChange={(e) => setF({ ...f, lot_number: e.target.value.toUpperCase() })} placeholder="ex. A1234" />
            </Field>
            <Field label="Date de péremption" error={errs.expiry_date} hint="Inscrite sur la boîte (« EXP »).">
              <input className="input" type="date" required value={f.expiry_date} onChange={(e) => setF({ ...f, expiry_date: e.target.value })} />
            </Field>
            <Field label="Fournisseur" hint="Facultatif.">
              <input className="input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} placeholder="ex. Laborex" />
            </Field>
          </div>
        )}

        {type === "sortie" ? (
          <div>
            <p className="mb-2 text-sm font-medium">Pourquoi ?</p>
            <div className="mb-2 flex flex-wrap gap-2">
              {REASONS.map((r) => (
                <button key={r} type="button" className={`rounded-full border px-3 py-1 text-xs ${f.note === r ? "border-brand bg-brand text-white" : "border-line hover:bg-paper"}`} onClick={() => setF({ ...f, note: r })}>
                  {r}
                </button>
              ))}
            </div>
            <input className="input" required minLength={3} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Ou écrivez la raison" />
            {errs.note && <p className="mt-1 text-xs text-red-700">{errs.note}</p>}
          </div>
        ) : (
          <Field label="Remarque (facultatif)">
            <input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={type === "inventaire" ? "ex. inventaire de fin de mois" : "ex. bon de livraison n° 1234"} />
          </Field>
        )}

        {productName && current !== undefined && (qty > 0 || type === "inventaire") && (
          <div className={`rounded-md p-4 text-sm ${after !== null && after < 0 ? "bg-red-50 text-red-900" : "bg-brand-soft/50"}`}>
            {after !== null && after < 0 ? (
              <>Impossible : il n’y a que {plural(current, "boîte")} de {productName} en stock.</>
            ) : (
              <>
                {type === "entree" && <>Vous allez <strong>ajouter {plural(qty, "boîte")}</strong> de {productName}</>}
                {type === "sortie" && <>Vous allez <strong>retirer {plural(qty, "boîte")}</strong> de {productName}</>}
                {type === "inventaire" && <>Vous avez <strong>compté {plural(qty, "boîte")}</strong> de {productName}</>}
                {shopName ? <> à {shopName}</> : null}. Le stock passe de <strong>{current}</strong> à <strong>{after}</strong>.
                {after === 0 && current > 0 && <> Le produit s’affichera « Rupture » sur le site.</>}
                {current === 0 && (after ?? 0) > 0 && <> Il redevient disponible sur le site.</>}
              </>
            )}
          </div>
        )}

        {error && !Object.keys(errs).length ? <Alert>{errorMessage(error)}</Alert> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending || !ready}>
            {save.isPending ? "Enregistrement…" : choice.button}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Retirer un lot (périmé, rappelé…) : ses boîtes restantes sortent du stock. */
export function WithdrawBatchDialog({ shopId, batchId, label, onClose }: { shopId: number; batchId: number; label: string; onClose: () => void }) {
  const act = useAction<{ note: string }>("post", officineApi(shopId, `/stock/batches/${batchId}/withdraw`));
  return (
    <ReasonDialog
      title="Retirer ces boîtes du rayon"
      description={<>{label}. Toutes les boîtes restantes de ce lot sortent du stock et ne pourront plus être vendues.</>}
      confirmLabel="Retirer du stock"
      danger
      minLength={3}
      placeholder="Pourquoi ? (périmé, rappel du laboratoire…)"
      onConfirm={(note) => act.mutateAsync({ note })}
      onClose={onClose}
    />
  );
}
