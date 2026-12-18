"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Badge, Empty, Field, Loading, Modal, PageHeader, Table } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import type { Paginated, Pharmacy } from "@/lib/types";

type Promo = {
  id: number;
  code: string;
  label: string | null;
  type: "percent" | "fixed";
  value: number;
  min_amount: number;
  max_discount: number | null;
  max_uses: number | null;
  per_user: number;
  shop_id: number | null;
  shop: { id: number; name: string } | null;
  first_order_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  uses: number;
  discounts: number;
  state: "actif" | "suspendu" | "expiré" | "à venir";
};

const TONE = { actif: "green", suspendu: "gray", expiré: "gray", "à venir": "amber" } as const;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : null);
const toInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/** Codes promo : remise sur les articles d'une commande (hors livraison). */
export default function PromoPage() {
  const { data, error, isPending } = useApi<{ codes: Promo[] }>("/promo-codes");
  const [editing, setEditing] = useState<Promo | "new" | null>(null);
  const toggle = useAction<{ id: number; active: boolean }>("patch", (v) => `/promo-codes/${v.id}`);
  const remove = useAction<{ id: number }>("delete", (v) => `/promo-codes/${v.id}`);

  return (
    <div>
      <PageHeader
        title="Codes promo"
        actions={
          <button className="btn btn-primary gap-2" onClick={() => setEditing("new")}>
            <Plus size={16} /> Nouveau code
          </button>
        }
      />
      {error && <Alert>{errorMessage(error)}</Alert>}
      {isPending ? (
        <Loading />
      ) : !data?.codes.length ? (
        <Empty title="Aucun code promo" />
      ) : (
        <Table head={["Code", "Remise", "Conditions", "Période", "Utilisations", "État", ""]}>
          {data.codes.map((p) => (
            <tr key={p.id}>
              <td className="td">
                <span className="font-mono font-medium">{p.code}</span>
                {p.label && <span className="block text-xs text-muted">{p.label}</span>}
              </td>
              <td className="td tabular-nums">
                {p.type === "percent" ? `${p.value} %` : fcfa(p.value)}
                {p.max_discount && <span className="block text-xs text-muted">max {fcfa(p.max_discount)}</span>}
              </td>
              <td className="td text-xs text-muted">
                {[p.min_amount > 0 && `dès ${fcfa(p.min_amount)}`, p.shop?.name, p.first_order_only && "1re commande", p.per_user ? `${p.per_user}× par client` : "illimité par client"].filter(Boolean).join(" · ")}
              </td>
              <td className="td text-xs text-muted">{day(p.starts_at) || day(p.ends_at) ? `${day(p.starts_at) ?? "…"} → ${day(p.ends_at) ?? "…"}` : "Sans limite"}</td>
              <td className="td tabular-nums">
                {p.uses}
                {p.max_uses ? ` / ${p.max_uses}` : ""}
                {p.discounts > 0 && <span className="block text-xs text-muted">{fcfa(p.discounts)} offerts</span>}
              </td>
              <td className="td">
                <Badge tone={TONE[p.state]}>{p.state}</Badge>
              </td>
              <td className="td">
                <div className="flex justify-end gap-1">
                  <button className="btn btn-secondary h-8" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: p.id, active: !p.active })}>
                    {p.active ? "Suspendre" : "Réactiver"}
                  </button>
                  <button className="btn btn-secondary h-8 px-2" title="Modifier" onClick={() => setEditing(p)}>
                    <Pencil size={15} />
                  </button>
                  <button className="btn btn-secondary h-8 px-2" title="Supprimer" disabled={remove.isPending} onClick={() => confirm(`Supprimer le code ${p.code} ?`) && remove.mutate({ id: p.id })}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && <PromoForm promo={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PromoForm({ promo, onClose }: { promo: Promo | null; onClose: () => void }) {
  const [f, setF] = useState({
    code: promo?.code ?? "",
    label: promo?.label ?? "",
    type: promo?.type ?? "percent",
    value: String(promo?.value ?? ""),
    min_amount: promo?.min_amount ? String(promo.min_amount) : "",
    max_discount: promo?.max_discount ? String(promo.max_discount) : "",
    max_uses: promo?.max_uses ? String(promo.max_uses) : "",
    per_user: String(promo?.per_user ?? 1),
    shop_id: promo?.shop_id ? String(promo.shop_id) : "",
    first_order_only: promo?.first_order_only ?? false,
    starts_at: toInput(promo?.starts_at ?? null),
    ends_at: toInput(promo?.ends_at ?? null),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const shops = useApi<Paginated<Pharmacy>>("/pharmacies", { per_page: 100, account: "active" });
  const create = useAction<Record<string, unknown>>("post", "/promo-codes");
  const update = useAction<Record<string, unknown>>("patch", (v) => `/promo-codes/${v.id}`);
  const busy = create.isPending || update.isPending;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const body = {
      id: promo?.id,
      code: f.code,
      label: f.label.trim() || null,
      type: f.type,
      value: Number(f.value),
      min_amount: num(f.min_amount) ?? 0,
      max_discount: f.type === "percent" ? num(f.max_discount) : null,
      max_uses: num(f.max_uses),
      per_user: num(f.per_user) ?? 0,
      shop_id: num(f.shop_id),
      first_order_only: f.first_order_only,
      starts_at: f.starts_at ? new Date(f.starts_at + "T00:00").toISOString() : null,
      ends_at: f.ends_at ? new Date(f.ends_at + "T23:59:59").toISOString() : null,
    };
    try {
      await (promo ? update : create).mutateAsync(body);
      onClose();
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(Object.keys(fe).length ? fe : { form: errorMessage(err) });
    }
  }

  return (
    <Modal title={promo ? `Modifier ${promo.code}` : "Nouveau code promo"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {errors.form && <Alert>{errors.form}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" error={errors.code}>
            <input className="input font-mono uppercase" required maxLength={40} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/\s/g, "") })} placeholder="BIENVENUE10" />
          </Field>
          <Field label="Nom interne (facultatif)" error={errors.label}>
            <input className="input" maxLength={255} value={f.label} onChange={set("label")} placeholder="Campagne de lancement" />
          </Field>
          <Field label="Type" error={errors.type}>
            <select className="input" value={f.type} onChange={set("type")}>
              <option value="percent">Pourcentage</option>
              <option value="fixed">Montant fixe</option>
            </select>
          </Field>
          <Field label={f.type === "percent" ? "Remise (%)" : "Remise (FCFA)"} error={errors.value}>
            <input type="number" className="input" required min={1} max={f.type === "percent" ? 100 : undefined} value={f.value} onChange={set("value")} />
          </Field>
          {f.type === "percent" && (
            <Field label="Remise maximale (FCFA)" error={errors.max_discount}>
              <input type="number" className="input" min={1} value={f.max_discount} onChange={set("max_discount")} placeholder="Aucune" />
            </Field>
          )}
          <Field label="Montant minimum d’articles (FCFA)" error={errors.min_amount}>
            <input type="number" className="input" min={0} value={f.min_amount} onChange={set("min_amount")} placeholder="Aucun" />
          </Field>
          <Field label="Utilisations au total" error={errors.max_uses}>
            <input type="number" className="input" min={1} value={f.max_uses} onChange={set("max_uses")} placeholder="Illimité" />
          </Field>
          <Field label="Par client (0 = illimité)" error={errors.per_user}>
            <input type="number" className="input" min={0} value={f.per_user} onChange={set("per_user")} />
          </Field>
          <Field label="Début" error={errors.starts_at}>
            <input type="date" className="input" value={f.starts_at} onChange={set("starts_at")} />
          </Field>
          <Field label="Fin" error={errors.ends_at}>
            <input type="date" className="input" value={f.ends_at} onChange={set("ends_at")} />
          </Field>
        </div>
        <Field label="Pharmacie" error={errors.shop_id}>
          <select className="input" value={f.shop_id} onChange={set("shop_id")}>
            <option value="">Toutes les pharmacies</option>
            {(shops.data?.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.first_order_only} onChange={(e) => setF({ ...f, first_order_only: e.target.checked })} /> Réservé à une première commande
        </label>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
      </form>
    </Modal>
  );
}
