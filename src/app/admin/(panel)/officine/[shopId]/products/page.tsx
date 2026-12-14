"use client";

import { NewProductDialog } from "@/components/stock/NewProduct";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, SearchInput, Select, StockBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";
import type { OfficineProduct, Paginated } from "@/lib/types";

/** Produits de l'officine (§7) : mise en vente seulement avec une fiche réglementaire complète. */
export default function OfficineProducts() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  const manage = !!ws.data?.permissions.includes("officine.products.manage");
  const { filters, set, setPage } = useFilters({ q: "", status: "", stock: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<OfficineProduct>>(officineApi(shopId, "/products"), filters);
  const [editing, setEditing] = useState<OfficineProduct | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle="Le stock se modifie dans « Stocks et lots » (entrées avec lot et péremption, sorties, inventaires)."
        actions={
          manage && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus size={16} /> Ajouter un médicament
            </button>
          )
        }
      />
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom, DCI, laboratoire, code-barres…" />
        <Select label="État" value={filters.status} onChange={(v) => set("status", v)} options={[["", "En vente et hors vente"], ["active", "En vente"], ["archived", "Hors vente"]]} />
        <Select label="Stock" value={filters.stock} onChange={(v) => set("stock", v)} options={[["", "Tout stock"], ["out", "En rupture"], ["low", "Stock faible"]]} />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun produit" />
        ) : (
          <>
            <Table busy={isFetching} head={["Produit", "Prix", "Stock", "Fiche réglementaire", "État", "Mis à jour"]}>
              {data.data.map((p) => (
                <tr key={p.id} className={manage ? "cursor-pointer hover:bg-paper/60" : ""} onClick={() => manage && setEditing(p)}>
                  <td className="td">
                    <p className="font-medium">
                      {p.name} {p.prescription_required && <Badge tone="blue">Ordonnance</Badge>}
                    </p>
                    <p className="text-xs text-muted">{[p.dci, p.dosage, p.form, p.laboratory].filter(Boolean).join(" · ") || "—"}</p>
                  </td>
                  <td className="td whitespace-nowrap tabular-nums">{fcfa(p.price)}</td>
                  <td className="td">
                    <StockBadge stock={p.stock} />
                  </td>
                  <td className="td">{p.missing.length ? <Badge tone="amber">Manque : {p.missing.join(", ")}</Badge> : <Badge tone="green">Complète</Badge>}</td>
                  <td className="td">{p.archived_at ? <Badge>Hors vente</Badge> : <Badge tone="green">En vente</Badge>}</td>
                  <td className="td whitespace-nowrap text-muted">{date(p.updated_at)}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
      {editing === "new" && <NewProductDialog shopId={shopId} onClose={() => setEditing(null)} />}
      {editing && editing !== "new" && <ProductEditor shopId={shopId} product={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const FIELDS = [
  ["dci", "DCI (molécule)"],
  ["dosage", "Dosage"],
  ["form", "Forme"],
  ["packaging", "Conditionnement"],
  ["laboratory", "Laboratoire"],
  ["barcode", "Code-barres"],
] as const;

function ProductEditor({ shopId, product, onClose }: { shopId: number; product: OfficineProduct | null; onClose: () => void }) {
  const creating = product === null;
  const [f, setF] = useState({
    name: product?.name ?? "",
    price: product ? String(product.price) : "",
    description: product?.description ?? "",
    dci: product?.dci ?? "",
    dosage: product?.dosage ?? "",
    form: product?.form ?? "",
    packaging: product?.packaging ?? "",
    laboratory: product?.laboratory ?? "",
    barcode: product?.barcode ?? "",
    prescription_required: product?.prescription_required ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<boolean | null>(null);
  const save = useAction<Record<string, unknown>>(creating ? "post" : "patch", officineApi(shopId, creating ? "/products" : `/products/${product?.id}`));
  const publish = useAction<{ on_sale: boolean; reason?: string }>("post", officineApi(shopId, `/products/${product?.id}/publish`));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    const n = (v: string) => (v.trim() === "" ? null : v.trim());
    try {
      await save.mutateAsync({
        name: f.name.trim(),
        price: Number(f.price),
        description: n(f.description),
        dci: n(f.dci),
        dosage: n(f.dosage),
        form: n(f.form),
        packaging: n(f.packaging),
        laboratory: n(f.laboratory),
        barcode: n(f.barcode),
        prescription_required: f.prescription_required,
      });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  if (publishing !== null && product) {
    return (
      <ReasonDialog
        title={publishing ? "Mettre en vente" : "Retirer de la vente"}
        description={publishing ? "Le produit sera visible et réservable sur PharmaConnect." : "Le produit ne sera plus visible sur PharmaConnect."}
        confirmLabel={publishing ? "Mettre en vente" : "Retirer"}
        danger={!publishing}
        optional
        onConfirm={(reason) => publish.mutateAsync({ on_sale: publishing, ...(reason ? { reason } : {}) })}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title={creating ? "Ajouter un produit" : product.name} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        {creating && <Alert tone="info">Sans DCI, dosage, forme et laboratoire, le produit est enregistré hors vente (vérification réglementaire).</Alert>}
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field label="Nom commercial" error={errors.name}>
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </Field>
          <Field label="Prix (FCFA)" error={errors.price}>
            <input className="input" type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {FIELDS.map(([k, label]) => (
            <Field key={k} label={label} error={errors[k]}>
              <input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </Field>
          ))}
        </div>
        <Field label="Description" error={errors.description}>
          <textarea className="input" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={f.prescription_required} onChange={(e) => setF({ ...f, prescription_required: e.target.checked })} />
          Délivré uniquement sur ordonnance
        </label>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!creating ? (
            <button type="button" className={product.archived_at ? "btn btn-secondary" : "btn btn-danger"} onClick={() => setPublishing(!!product.archived_at)}>
              {product.archived_at ? "Mettre en vente" : "Retirer de la vente"}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              {save.isPending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
