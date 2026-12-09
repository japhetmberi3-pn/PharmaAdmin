"use client";

/* eslint-disable @next/next/no-img-element -- images servies par le backend (autre origine) */
import { useState } from "react";
import { Archive, ArchiveRestore, Package, Plus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, SearchInput, Select, StockBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Paginated, Pharmacy, Product } from "@/lib/types";

export default function ProductsPage() {
  const { can } = useAuth();
  const { filters, set, setPage } = useFilters({ q: "", status: "", check: "", stock: "", prescription: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Product>>("/products", filters);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const manage = can("products.manage");

  return (
    <>
      <PageHeader
        title="Catalogue"
        subtitle="Fiches médicaments de toutes les pharmacies : contrôle qualité, doublons, corrections."
        actions={
          manage && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus size={16} /> Ajouter un produit
            </button>
          )
        }
      />
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom, DCI, laboratoire, code-barres…" />
        <Select label="Contrôle" value={filters.check} onChange={(v) => set("check", v)} options={[["", "Toutes les fiches"], ["incomplete", "Fiches incomplètes"], ["duplicates", "Doublons possibles"]]} />
        <Select label="Stock" value={filters.stock} onChange={(v) => set("stock", v)} options={[["", "Tout stock"], ["out", "En rupture"], ["low", "Stock faible"]]} />
        <Select label="Ordonnance" value={filters.prescription} onChange={(v) => set("prescription", v)} options={[["", "Avec ou sans ordonnance"], ["1", "Sur ordonnance"], ["0", "Sans ordonnance"]]} />
        <Select label="État" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Actifs et archivés"], ["active", "Actifs"], ["archived", "Archivés"]]} />
      </Toolbar>

      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun produit">Modifiez les filtres ou la recherche.</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["Produit", "Pharmacie", "Prix", "Stock", "Fiche", "Mis à jour"]}>
              {data.data.map((p) => (
                <tr key={p.id} className={manage ? "cursor-pointer hover:bg-paper/60" : ""} onClick={() => manage && setEditing(p)}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-chip text-muted">
                          <Package size={18} />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium">
                          {p.name} {p.prescription_required && <Badge tone="blue">Ordonnance</Badge>} {p.archived_at && <Badge>Archivé</Badge>}
                        </p>
                        <p className="truncate text-xs text-muted">{[p.dci, p.dosage, p.form, p.laboratory].filter(Boolean).join(" · ") || "—"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="td">
                    {p.shop?.name ?? "—"}
                    {p.shop?.account_status === "suspended" && <p className="text-xs text-red-700">pharmacie suspendue</p>}
                  </td>
                  <td className="td whitespace-nowrap tabular-nums">{fcfa(p.price)}</td>
                  <td className="td">
                    <StockBadge stock={p.stock} />
                  </td>
                  <td className="td">{p.missing.length ? <Badge tone="amber">Manque : {p.missing.join(", ")}</Badge> : <Badge tone="green">Complète</Badge>}</td>
                  <td className="td whitespace-nowrap text-muted">{date(p.updated_at)}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>

      {editing && <ProductEditor product={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

type Form = {
  shop_id: string;
  name: string;
  price: string;
  stock: string;
  dci: string;
  dosage: string;
  form: string;
  packaging: string;
  laboratory: string;
  barcode: string;
  description: string;
  prescription_required: boolean;
  reason: string;
};

function ProductEditor({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { can } = useAuth();
  const creating = product === null;
  const [f, setF] = useState<Form>({
    shop_id: "",
    name: product?.name ?? "",
    price: product ? String(product.price) : "",
    stock: product ? String(product.stock) : "0",
    dci: product?.dci ?? "",
    dosage: product?.dosage ?? "",
    form: product?.form ?? "",
    packaging: product?.packaging ?? "",
    laboratory: product?.laboratory ?? "",
    barcode: product?.barcode ?? "",
    description: product?.description ?? "",
    prescription_required: product?.prescription_required ?? false,
    reason: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);

  const shops = useApi<Paginated<Pharmacy>>(creating && can("pharmacies.view") ? "/pharmacies" : null, { per_page: 100 });
  const save = useAction<Record<string, unknown>>(creating ? "post" : "patch", creating ? "/products" : `/products/${product?.id}`);
  const archive = useAction<{ reason: string; archived: boolean }>("post", `/products/${product?.id}/archive`);

  const stockChanged = !creating && Number(f.stock) !== product.stock;
  const input = (k: keyof Form) => ({
    value: f[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    const nullable = (v: string) => (v.trim() === "" ? null : v.trim());
    const payload: Record<string, unknown> = {
      name: f.name.trim(),
      price: Number(f.price),
      stock: Number(f.stock),
      dci: nullable(f.dci),
      dosage: nullable(f.dosage),
      form: nullable(f.form),
      packaging: nullable(f.packaging),
      laboratory: nullable(f.laboratory),
      barcode: nullable(f.barcode),
      description: nullable(f.description),
      prescription_required: f.prescription_required,
    };
    if (creating) payload.shop_id = Number(f.shop_id);
    if (f.reason.trim()) payload.reason = f.reason.trim();
    try {
      await save.mutateAsync(payload);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  if (archiving && product) {
    const archived = !product.archived_at;
    return (
      <ReasonDialog
        title={archived ? "Archiver la fiche" : "Restaurer la fiche"}
        description={archived ? "Le produit n’apparaîtra plus sur PharmaConnect. L’historique des commandes est conservé." : "Le produit redevient visible sur PharmaConnect."}
        confirmLabel={archived ? "Archiver" : "Restaurer"}
        danger={archived}
        minLength={3}
        onConfirm={(reason) => archive.mutateAsync({ reason, archived })}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title={creating ? "Ajouter un produit" : product.name} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        {creating && (
          <Field label="Pharmacie" error={errors.shop_id}>
            {shops.data ? (
              <select className="select w-full" {...input("shop_id")} required>
                <option value="">Choisir une pharmacie…</option>
                {shops.data.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.city ? ` — ${s.city}` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <input className="input" inputMode="numeric" placeholder="N° de la pharmacie" {...input("shop_id")} required />
            )}
          </Field>
        )}
        {!creating && product.shop && <p className="-mt-2 text-sm text-muted">Pharmacie : {product.shop.name}</p>}

        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Nom commercial" error={errors.name}>
            <input className="input" {...input("name")} required />
          </Field>
          <Field label="Prix (FCFA)" error={errors.price}>
            <input className="input" type="number" min={0} step="1" {...input("price")} required />
          </Field>
          <Field label="Stock" error={errors.stock}>
            <input className="input" type="number" min={0} step="1" {...input("stock")} required />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="DCI (molécule)" error={errors.dci}>
            <input className="input" {...input("dci")} placeholder="Paracétamol" />
          </Field>
          <Field label="Dosage" error={errors.dosage}>
            <input className="input" {...input("dosage")} placeholder="500 mg" />
          </Field>
          <Field label="Forme" error={errors.form}>
            <input className="input" list="forms" {...input("form")} placeholder="Comprimé" />
            <datalist id="forms">
              {["Comprimé", "Gélule", "Sirop", "Solution injectable", "Pommade", "Crème", "Suppositoire", "Collyre", "Sachet"].map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </Field>
          <Field label="Conditionnement" error={errors.packaging}>
            <input className="input" {...input("packaging")} placeholder="Boîte de 16" />
          </Field>
          <Field label="Laboratoire" error={errors.laboratory}>
            <input className="input" {...input("laboratory")} />
          </Field>
          <Field label="Code-barres" error={errors.barcode}>
            <input className="input font-mono" {...input("barcode")} />
          </Field>
        </div>
        <Field label="Description" error={errors.description}>
          <textarea className="input" rows={2} {...input("description")} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={f.prescription_required} onChange={(e) => setF({ ...f, prescription_required: e.target.checked })} />
          Délivré uniquement sur ordonnance
        </label>

        {!creating && (
          <Field label={stockChanged ? "Motif de la correction de stock (obligatoire)" : "Motif (facultatif)"} error={errors.reason} hint={stockChanged ? `Stock déclaré par la pharmacie : ${product.stock}. La correction sera journalisée.` : undefined}>
            <input className="input" {...input("reason")} required={stockChanged} minLength={stockChanged ? 5 : undefined} />
          </Field>
        )}

        {error && <Alert>{error}</Alert>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {!creating ? (
            <button type="button" className="btn btn-danger" onClick={() => setArchiving(true)}>
              {product.archived_at ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              {product.archived_at ? "Restaurer" : "Archiver"}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              {save.isPending ? "Enregistrement…" : creating ? "Ajouter" : "Enregistrer"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
