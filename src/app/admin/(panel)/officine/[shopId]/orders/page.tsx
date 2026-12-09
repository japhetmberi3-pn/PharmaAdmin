"use client";

import { useState } from "react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Loading, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, date, fcfa, ORDER_STATUS, ORDER_TYPE, PAYMENT_STATUS } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";
import type { OfficineOrder, Paginated } from "@/lib/types";

const NEXT_LABEL: Record<string, string> = { confirmed: "Confirmer", preparing: "Préparer", shipped: "Prête / expédiée", delivered: "Remise au client", cancelled: "Annuler" };

type Detail = OfficineOrder & {
  recipient_name: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  items: { id: number; product: { id: number; name: string; stock: number } | null; quantity: number; price: number; total: number }[];
  history: { actor_name: string | null; action: string; reason: string | null; created_at: string }[];
};

/** Commandes et réservations de l'officine (§11) : confirmation, préparation, remise, annulation. */
export default function OfficineOrders() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  const manage = !!ws.data?.permissions.includes("officine.orders.manage");
  const { filters, set, setPage } = useFilters({ q: "", status: "", type: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<OfficineOrder>>(officineApi(shopId, "/orders"), filters);
  const [open, setOpen] = useState<number | null>(null);
  const [cancel, setCancel] = useState<OfficineOrder | null>(null);
  const change = useAction<{ id: number; status: string; reason?: string }>("patch", (v) => officineApi(shopId, `/orders/${v.id}/status`));
  const [err, setErr] = useState<string | null>(null);

  const go = async (o: OfficineOrder, status: string) => {
    if (status === "cancelled") return setCancel(o);
    setErr(null);
    try {
      await change.mutateAsync({ id: o.id, status });
    } catch (e) {
      setErr(errorMessage(e));
    }
  };

  return (
    <>
      <PageHeader title="Commandes et réservations" subtitle="Seuls les articles de votre officine sont affichés. Une réservation non confirmée sous 48 h est annulée et son stock libéré automatiquement." />
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="N° de suivi, client…" />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Tous les statuts"], ...Object.entries(ORDER_STATUS).map(([k, [l]]) => [k, l] as [string, string])]} />
        <Select label="Type" value={filters.type} onChange={(v) => set("type", v)} options={[["", "Tous les types"], ["purchase", "Réservations (retrait)"], ["delivery", "Livraisons"]]} />
      </Toolbar>
      {err && (
        <div className="mb-4">
          <Alert>{err}</Alert>
        </div>
      )}
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucune commande" />
        ) : (
          <>
            <Table busy={isFetching} head={["N° de suivi", "Client", "Type", "Art.", "Montant", "Statut", "Date", manage ? "Actions" : ""]}>
              {data.data.map((o) => (
                <tr key={o.id}>
                  <td className="td font-mono text-[13px]">
                    <button type="button" className="link" onClick={() => setOpen(o.id)}>
                      {o.tracking_number ?? `#${o.id}`}
                    </button>
                  </td>
                  <td className="td">{o.client ?? "—"}</td>
                  <td className="td whitespace-nowrap">{ORDER_TYPE[o.order_type]}</td>
                  <td className="td tabular-nums">{o.items_count}</td>
                  <td className="td whitespace-nowrap tabular-nums">
                    {fcfa(o.total)}
                    <div className="mt-1">
                      <StatusBadge map={PAYMENT_STATUS} value={o.payment_status} />
                    </div>
                  </td>
                  <td className="td">
                    <StatusBadge map={ORDER_STATUS} value={o.status} />
                    {o.expires_at && <p className="mt-1 text-xs text-muted">expire {date(o.expires_at, true)}</p>}
                  </td>
                  <td className="td whitespace-nowrap text-muted">{date(o.created_at)}</td>
                  <td className="td">
                    {manage && (
                      <div className="flex flex-wrap gap-1">
                        {o.next.map((s) => (
                          <button key={s} type="button" disabled={change.isPending} onClick={() => go(o, s)} className={`btn h-8 px-3 text-xs ${s === "cancelled" ? "btn-danger" : "btn-secondary"}`}>
                            {NEXT_LABEL[s]}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>

      {open && <OrderDetail shopId={shopId} id={open} onClose={() => setOpen(null)} />}
      {cancel && (
        <ReasonDialog
          title={`Annuler ${cancel.tracking_number ?? `#${cancel.id}`}`}
          description="Les quantités réservées sont remises en stock."
          confirmLabel="Annuler la commande"
          danger
          minLength={3}
          onConfirm={(reason) => change.mutateAsync({ id: cancel.id, status: "cancelled", reason })}
          onClose={() => setCancel(null)}
        />
      )}
    </>
  );
}

function OrderDetail({ shopId, id, onClose }: { shopId: number; id: number; onClose: () => void }) {
  const { data, error, isPending } = useApi<{ order: Detail }>(officineApi(shopId, `/orders/${id}`));
  const o = data?.order;
  return (
    <Modal title={o ? `Commande ${o.tracking_number ?? `#${o.id}`}` : "Commande"} onClose={onClose} wide>
      {isPending ? (
        <Loading />
      ) : error || !o ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2">
            <StatusBadge map={ORDER_STATUS} value={o.status} />
            <Badge>{ORDER_TYPE[o.order_type]}</Badge>
            <span className="text-muted">{date(o.created_at, true)}</span>
          </div>
          <p>
            <strong>{o.client ?? "—"}</strong>
            {o.recipient_name && ` · pour ${o.recipient_name}`} {o.phone && ` · ${o.phone}`}
            {o.address && <span className="block text-muted">{[o.address, o.city].filter(Boolean).join(", ")}</span>}
          </p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 px-4 py-2.5">
                <span>
                  {i.quantity} × {i.product?.name ?? "Produit supprimé"} <span className="text-xs text-muted">(stock : {i.product?.stock ?? "—"})</span>
                </span>
                <span className="tabular-nums">{fcfa(i.total)}</span>
              </li>
            ))}
            <li className="flex justify-between px-4 py-2.5 font-semibold">
              <span>Total (votre officine)</span>
              <span className="tabular-nums">{fcfa(o.total)}</span>
            </li>
          </ul>
          {o.history.length > 0 && (
            <div>
              <p className="label">Historique</p>
              <ul className="space-y-1 text-xs text-muted">
                {o.history.map((h, i) => (
                  <li key={i}>
                    {date(h.created_at, true)} · {h.actor_name} · {action(h.action)}
                    {h.reason && ` — ${h.reason}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
