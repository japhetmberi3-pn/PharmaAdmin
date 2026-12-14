"use client";

import { useState } from "react";
import { Check, Circle } from "lucide-react";
import { Alert, Field, Modal } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/Toast";
import { officineApi } from "@/lib/officine";

const FORMS = ["Comprimé", "Comprimé effervescent", "Gélule", "Sirop", "Suspension buvable", "Solution injectable", "Pommade / crème", "Collyre", "Gouttes", "Sachet", "Suppositoire", "Spray", "Autre"];

/**
 * Ajouter un médicament à une pharmacie, en langage simple : ce qu'il faut pour qu'il soit visible
 * sur le site est indiqué au fur et à mesure, et l'on peut donner tout de suite le stock reçu.
 */
export function NewProductDialog({ shopId: fixedShop, shopName, pharmacies = [], onClose }: { shopId?: number; shopName?: string; pharmacies?: { id: number; name: string }[]; onClose: () => void }) {
  const [shopId, setShopId] = useState(fixedShop ? String(fixedShop) : "");
  const [f, setF] = useState({ name: "", dci: "", dosage: "", form: "", laboratory: "", packaging: "", barcode: "", price: "", prescription_required: false, description: "" });
  const [stock, setStock] = useState({ quantity: "", lot_number: "", expiry_date: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v });
  const checklist: [string, boolean][] = [
    ["Nom du médicament", !!f.name.trim()],
    ["Molécule (DCI)", !!f.dci.trim()],
    ["Dosage", !!f.dosage.trim()],
    ["Forme", !!f.form.trim()],
    ["Laboratoire", !!f.laboratory.trim()],
    ["Prix", f.price !== ""],
  ];
  const complete = checklist.every(([, ok]) => ok);
  const withStock = Number(stock.quantity) > 0;
  const name = shopName ?? pharmacies.find((p) => String(p.id) === shopId)?.name;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setError(null);
    setBusy(true);
    const n = (v: string) => (v.trim() === "" ? null : v.trim());
    try {
      const r = await api.post(officineApi(Number(shopId), "/products"), {
        name: f.name.trim(), price: Number(f.price), dci: n(f.dci), dosage: n(f.dosage), form: n(f.form), laboratory: n(f.laboratory),
        packaging: n(f.packaging), barcode: n(f.barcode), description: n(f.description), prescription_required: f.prescription_required,
      });
      if (withStock) {
        try {
          await api.post(officineApi(Number(shopId), "/stock/movements"), { type: "entree", product_id: r.data.product.id, quantity: Number(stock.quantity), lot_number: stock.lot_number, expiry_date: stock.expiry_date, note: "Stock de départ" });
        } catch (err) {
          setError(`Le médicament est créé, mais le stock n’a pas été ajouté : ${errorMessage(err)} Ajoutez-le avec « Mettre à jour un stock ».`);
          setBusy(false);
          void queryClient.invalidateQueries();
          return;
        }
      }
      toast(withStock ? `${f.name} ajouté avec ${stock.quantity} boîte${Number(stock.quantity) > 1 ? "s" : ""}.` : `${f.name} ajouté.`);
      void queryClient.invalidateQueries();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={name ? `Ajouter un médicament · ${name}` : "Ajouter un médicament"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        {!fixedShop && (
          <Field label="Dans quelle pharmacie ?">
            <select className="select w-full" required value={shopId} onChange={(e) => setShopId(e.target.value)}>
              <option value="">Choisir la pharmacie…</option>
              {pharmacies.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
        )}

        <section>
          <p className="mb-2 text-sm font-medium">1. Le médicament (recopiez ce qui est écrit sur la boîte)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom du médicament" error={errors.name} hint="Le nom en gros sur la boîte.">
              <input className="input" required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="ex. Doliprane" />
            </Field>
            <Field label="Molécule (DCI)" error={errors.dci} hint="Le nom scientifique, souvent sous le nom.">
              <input className="input" value={f.dci} onChange={(e) => set("dci", e.target.value)} placeholder="ex. Paracétamol" />
            </Field>
            <Field label="Dosage" error={errors.dosage}>
              <input className="input" value={f.dosage} onChange={(e) => set("dosage", e.target.value)} placeholder="ex. 1000 mg" />
            </Field>
            <Field label="Forme" error={errors.form}>
              <select className="select w-full" value={f.form} onChange={(e) => set("form", e.target.value)}>
                <option value="">Choisir…</option>
                {FORMS.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Laboratoire" error={errors.laboratory} hint="Le fabricant, en petit sur la boîte.">
              <input className="input" value={f.laboratory} onChange={(e) => set("laboratory", e.target.value)} placeholder="ex. Sanofi" />
            </Field>
            <Field label="Contenu de la boîte" error={errors.packaging} hint="Facultatif.">
              <input className="input" value={f.packaging} onChange={(e) => set("packaging", e.target.value)} placeholder="ex. boîte de 8 comprimés" />
            </Field>
            <Field label="Code-barres" error={errors.barcode} hint="Facultatif : les chiffres sous les barres.">
              <input className="input" inputMode="numeric" value={f.barcode} onChange={(e) => set("barcode", e.target.value.replace(/\s/g, ""))} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" className="size-4 accent-brand" checked={f.prescription_required} onChange={(e) => set("prescription_required", e.target.checked)} />
              Vendu seulement sur ordonnance
            </label>
          </div>
        </section>

        <section>
          <p className="mb-2 text-sm font-medium">2. Le prix de vente</p>
          <div className="flex items-center gap-2">
            <input className="input max-w-[200px]" type="number" min={0} required value={f.price} onChange={(e) => set("price", e.target.value)} placeholder="ex. 1500" aria-label="Prix" />
            <span className="text-sm text-muted">FCFA la boîte</span>
          </div>
          {errors.price && <p className="mt-1 text-xs text-red-700">{errors.price}</p>}
        </section>

        <section>
          <p className="mb-2 text-sm font-medium">3. Boîtes déjà reçues <span className="font-normal text-muted">(facultatif, vous pourrez le faire plus tard)</span></p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nombre de boîtes">
              <input className="input" inputMode="numeric" value={stock.quantity} onChange={(e) => setStock({ ...stock, quantity: e.target.value.replace(/\D/g, "") })} placeholder="0" />
            </Field>
            <Field label="Numéro de lot" hint="« LOT » sur la boîte.">
              <input className="input" required={withStock} disabled={!withStock} value={stock.lot_number} onChange={(e) => setStock({ ...stock, lot_number: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Date de péremption" hint="« EXP » sur la boîte.">
              <input className="input" type="date" required={withStock} disabled={!withStock} value={stock.expiry_date} onChange={(e) => setStock({ ...stock, expiry_date: e.target.value })} />
            </Field>
          </div>
        </section>

        <div className={`rounded-md p-4 text-sm ${complete ? "bg-brand-soft/50" : "bg-amber-50"}`}>
          <p className="mb-2 font-medium">{complete ? "Tout est rempli : le médicament sera visible sur le site." : "Pour être visible sur le site, il manque encore :"}</p>
          <ul className="grid gap-1 sm:grid-cols-3">
            {checklist.map(([label, ok]) => (
              <li key={label} className={`flex items-center gap-1.5 ${ok ? "text-brand" : "text-amber-800"}`}>
                {ok ? <Check size={14} /> : <Circle size={10} />} {label}
              </li>
            ))}
          </ul>
          {!complete && <p className="mt-2 text-xs text-muted">Vous pouvez enregistrer quand même : il restera caché jusqu’à ce que la fiche soit complétée.</p>}
          {complete && !withStock && <p className="mt-2 text-xs text-muted">Sans boîtes reçues, il s’affichera « Rupture » jusqu’à la première livraison.</p>}
        </div>

        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !shopId}>
            {busy ? "Enregistrement…" : "Ajouter le médicament"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
