"use client";

import { useState } from "react";
import { Pencil, Phone, Plus } from "lucide-react";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, SearchInput, Select, Table, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi } from "@/lib/officine";
import type { Supplier } from "@/lib/purchasing";

export function Suppliers({ shopId, manage }: { shopId: number; manage: boolean }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState<"1" | "0" | "all">("1");
  const list = useApi<{ suppliers: Supplier[] }>(officineApi(shopId, "/suppliers"), { q, active });
  const [edit, setEdit] = useState<Supplier | "new" | null>(null);

  return (
    <Card padded={false}>
      <div className="border-b border-line p-4">
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="Nom, contact, téléphone…" />
          <Select label="Statut" value={active} onChange={setActive} options={[["1", "Actifs"], ["0", "Inactifs"], ["all", "Tous"]]} />
          {manage && (
            <button type="button" className="btn ml-auto" onClick={() => setEdit("new")}>
              <Plus size={16} /> Ajouter un fournisseur
            </button>
          )}
        </Toolbar>
      </div>
      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <div className="p-5"><Alert>{errorMessage(list.error)}</Alert></div>
      ) : !list.data?.suppliers.length ? (
        <Empty title="Aucun fournisseur">Ajoutez vos grossistes et laboratoires pour leur passer commande.</Empty>
      ) : (
        <Table head={["Fournisseur", "Contact", "Paiement", "Commandes", "Acheté", "Reste à payer", ""]}>
          {list.data.suppliers.map((s) => (
            <tr key={s.id}>
              <td className="td">
                <span className="font-medium">{s.name}</span> {!s.active && <Badge>Inactif</Badge>}
                {s.address && <p className="text-xs text-muted">{s.address}</p>}
              </td>
              <td className="td text-sm">
                {s.contact_name && <p>{s.contact_name}</p>}
                {s.phone && (
                  <a href={`tel:${s.phone.replace(/[^0-9+]/g, "")}`} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
                    <Phone size={12} /> {s.phone}
                  </a>
                )}
                {s.email && <p className="text-xs text-muted">{s.email}</p>}
              </td>
              <td className="td text-sm whitespace-nowrap">{s.payment_terms_days === null ? "—" : s.payment_terms_days === 0 ? "Comptant" : `${s.payment_terms_days} jours`}</td>
              <td className="td text-sm">{s.orders_count ?? 0}</td>
              <td className="td text-sm whitespace-nowrap">{fcfa(s.purchased ?? 0)}</td>
              <td className="td text-sm whitespace-nowrap">{s.balance ? <span className="font-medium text-amber-700">{fcfa(s.balance)}</span> : "—"}</td>
              <td className="td text-right">
                {manage && (
                  <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => setEdit(s)} aria-label={`Modifier ${s.name}`} title="Modifier">
                    <Pencil size={15} />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {edit && <SupplierForm shopId={shopId} supplier={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </Card>
  );
}

function SupplierForm({ shopId, supplier, onClose }: { shopId: number; supplier: Supplier | null; onClose: () => void }) {
  const [f, setF] = useState({
    name: supplier?.name ?? "",
    contact_name: supplier?.contact_name ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    payment_terms_days: supplier?.payment_terms_days?.toString() ?? "",
    notes: supplier?.notes ?? "",
    active: supplier?.active ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>(supplier ? "patch" : "post", officineApi(shopId, supplier ? `/suppliers/${supplier.id}` : "/suppliers"));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({
        ...f,
        contact_name: f.contact_name || null,
        phone: f.phone || null,
        email: f.email || null,
        address: f.address || null,
        notes: f.notes || null,
        payment_terms_days: f.payment_terms_days === "" ? null : Number(f.payment_terms_days),
      });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={supplier ? `Modifier ${supplier.name}` : "Nouveau fournisseur"} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" error={errors.name}>
            <input className="input" value={f.name} onChange={set("name")} required maxLength={150} autoFocus />
          </Field>
          <Field label="Personne à contacter" error={errors.contact_name}>
            <input className="input" value={f.contact_name} onChange={set("contact_name")} maxLength={120} />
          </Field>
          <Field label="Téléphone" error={errors.phone}>
            <input className="input" type="tel" value={f.phone} onChange={set("phone")} maxLength={30} />
          </Field>
          <Field label="E-mail" error={errors.email}>
            <input className="input" type="email" value={f.email} onChange={set("email")} maxLength={150} />
          </Field>
          <Field label="Adresse" error={errors.address}>
            <input className="input" value={f.address} onChange={set("address")} maxLength={255} />
          </Field>
          <Field label="Délai de paiement (jours)" error={errors.payment_terms_days} hint="Sert à calculer l’échéance des factures. 0 = comptant.">
            <input className="input" type="number" min={0} max={365} value={f.payment_terms_days} onChange={set("payment_terms_days")} />
          </Field>
        </div>
        <Field label="Notes" error={errors.notes}>
          <textarea className="input min-h-[70px]" value={f.notes} onChange={set("notes")} maxLength={500} />
        </Field>
        {supplier && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-brand" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
            Fournisseur actif (décochez pour ne plus lui passer commande)
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
      </form>
    </Modal>
  );
}
