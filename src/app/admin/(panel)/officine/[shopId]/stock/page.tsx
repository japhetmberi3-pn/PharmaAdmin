"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, Select, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import { BATCH_STATUS, MOVEMENT_LABEL, officineApi, useOfficine, useShopId } from "@/lib/officine";
import type { Batch, Movement, OfficineProduct, Paginated } from "@/lib/types";

/** Stocks de l'officine (§8) : mouvements tracés (qui, quand, pourquoi), lots et péremptions. */
export default function OfficineStock() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  const manage = !!ws.data?.permissions.includes("officine.stock.manage");
  const [tab, setTab] = useState<"batches" | "movements">("batches");
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader
        title="Stocks et lots"
        subtitle="Chaque mouvement est enregistré avec son auteur et sa date. Les sorties consomment d’abord les lots qui périment le plus tôt."
        actions={
          manage && (
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={16} /> Nouveau mouvement
            </button>
          )
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[["batches", "Lots et péremptions"], ["movements", "Historique des mouvements"]]} />
      {tab === "batches" ? <Batches shopId={shopId} manage={manage} /> : <Movements shopId={shopId} />}
      {adding && <MovementForm shopId={shopId} onClose={() => setAdding(false)} />}
    </>
  );
}

function Batches({ shopId, manage }: { shopId: number; manage: boolean }) {
  const { filters, set, setPage } = useFilters({ status: "in_stock" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Batch>>(officineApi(shopId, "/stock/batches"), filters);
  const [withdraw, setWithdraw] = useState<Batch | null>(null);
  const act = useAction<{ note: string }>("post", officineApi(shopId, `/stock/batches/${withdraw?.id}/withdraw`));

  return (
    <>
      <Toolbar>
        <Select label="Lots" value={filters.status} onChange={(v) => set("status", v)} options={[["in_stock", "En rayon"], ["expiring", "Péremption sous 90 jours"], ["expired", "Périmés encore en rayon"], ["all", "Tous les lots"]]} />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun lot">Les lots sont créés par les entrées de stock (numéro de lot et date de péremption).</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["Produit", "Lot", "Péremption", "Restant / reçu", "Fournisseur", "État", ""]}>
              {data.data.map((b) => {
                const [label, tone] = BATCH_STATUS[b.status];
                return (
                  <tr key={b.id}>
                    <td className="td font-medium">{b.product?.name ?? "—"}</td>
                    <td className="td font-mono text-[13px]">{b.lot_number}</td>
                    <td className="td whitespace-nowrap">
                      {date(b.expiry_date)}
                      <p className={`text-xs ${b.days_left < 0 ? "text-red-700" : b.days_left <= 90 ? "text-amber-800" : "text-muted"}`}>{b.days_left < 0 ? `périmé depuis ${-b.days_left} j` : `dans ${b.days_left} j`}</p>
                    </td>
                    <td className="td tabular-nums">
                      {b.remaining} / {b.quantity}
                    </td>
                    <td className="td text-muted">{b.supplier ?? "—"}</td>
                    <td className="td">
                      <Badge tone={tone}>{label}</Badge>
                    </td>
                    <td className="td text-right">
                      {manage && !b.withdrawn_at && b.remaining > 0 && (
                        <button type="button" className="btn btn-danger h-8 px-3 text-xs" onClick={() => setWithdraw(b)}>
                          Retirer le lot
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
      {withdraw && (
        <ReasonDialog
          title={`Retirer le lot ${withdraw.lot_number}`}
          description={`Les ${withdraw.remaining} unité(s) restantes de ${withdraw.product?.name} sortent du stock (périmé, rappel de lot…).`}
          confirmLabel="Retirer"
          danger
          minLength={3}
          onConfirm={(note) => act.mutateAsync({ note })}
          onClose={() => setWithdraw(null)}
        />
      )}
    </>
  );
}

function Movements({ shopId }: { shopId: number }) {
  const { filters, set, setPage } = useFilters({ reason: "", from: "", to: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Movement>>(officineApi(shopId, "/stock/movements"), filters);

  return (
    <>
      <Toolbar>
        <Select label="Type" value={filters.reason} onChange={(v) => set("reason", v)} options={[["", "Tous les mouvements"], ...Object.entries(MOVEMENT_LABEL).filter(([k]) => !["ajustement_site", "commande modifiée"].includes(k)).map(([k, l]) => [k, l] as [string, string])]} />
        <input type="date" className="select" value={filters.from} onChange={(e) => set("from", e.target.value)} aria-label="Du" />
        <input type="date" className="select" value={filters.to} onChange={(e) => set("to", e.target.value)} aria-label="Au" />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun mouvement" />
        ) : (
          <>
            <Table busy={isFetching} head={["Date", "Produit", "Type", "Variation", "Stock", "Motif", "Par"]}>
              {data.data.map((m) => (
                <tr key={m.id}>
                  <td className="td whitespace-nowrap text-muted">{date(m.at, true)}</td>
                  <td className="td font-medium">{m.product?.name ?? "—"}</td>
                  <td className="td">{MOVEMENT_LABEL[m.reason] ?? m.reason}</td>
                  <td className={`td font-medium tabular-nums ${m.change > 0 ? "text-emerald-700" : "text-red-700"}`}>
                    {m.change > 0 ? "+" : ""}
                    {m.change}
                  </td>
                  <td className="td tabular-nums text-muted">
                    {m.old_stock} → {m.new_stock}
                  </td>
                  <td className="td max-w-[260px] text-muted">{m.note ?? "—"}</td>
                  <td className="td">{m.actor ?? "Système"}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}

const TYPES: [string, string, string][] = [
  ["entree", "Entrée (réception)", "Quantité reçue"],
  ["sortie", "Sortie (casse, perte, don…)", "Quantité sortie"],
  ["ajustement", "Ajustement (+ / −)", "Correction (ex. -2 ou 3)"],
  ["inventaire", "Inventaire (comptage)", "Quantité comptée en rayon"],
];

function MovementForm({ shopId, onClose }: { shopId: number; onClose: () => void }) {
  const products = useApi<Paginated<OfficineProduct>>(officineApi(shopId, "/products"), { per_page: 100 });
  const [f, setF] = useState({ type: "entree", product_id: "", quantity: "", lot_number: "", expiry_date: "", supplier: "", note: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", officineApi(shopId, "/stock/movements"));
  const type = TYPES.find((t) => t[0] === f.type)!;
  const product = products.data?.data.find((p) => String(p.id) === f.product_id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({
        type: f.type,
        product_id: Number(f.product_id),
        quantity: Number(f.quantity),
        ...(f.type === "entree" ? { lot_number: f.lot_number, expiry_date: f.expiry_date, supplier: f.supplier || null } : {}),
        note: f.note || null,
      });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Nouveau mouvement de stock" onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select className="select w-full" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              {TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Produit" error={errors.product_id} hint={product ? `Stock actuel : ${product.stock}` : undefined}>
            <select className="select w-full" value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })} required>
              <option value="">Choisir…</option>
              {products.data?.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.stock})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={type[2]} error={errors.quantity}>
          <input className="input" type="number" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} required />
        </Field>
        {f.type === "entree" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="N° de lot" error={errors.lot_number}>
              <input className="input font-mono" value={f.lot_number} onChange={(e) => setF({ ...f, lot_number: e.target.value })} required />
            </Field>
            <Field label="Date de péremption" error={errors.expiry_date}>
              <input className="input" type="date" value={f.expiry_date} onChange={(e) => setF({ ...f, expiry_date: e.target.value })} required />
            </Field>
            <Field label="Fournisseur" error={errors.supplier}>
              <input className="input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} />
            </Field>
          </div>
        )}
        <Field label={["sortie", "ajustement"].includes(f.type) ? "Motif (obligatoire)" : "Commentaire"} error={errors.note}>
          <input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} required={["sortie", "ajustement"].includes(f.type)} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            {save.isPending ? "Enregistrement…" : "Enregistrer le mouvement"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
