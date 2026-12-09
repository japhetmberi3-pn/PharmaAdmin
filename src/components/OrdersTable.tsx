"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { StatusDialog } from "./StatusDialog";
import { Alert, Badge, Card, Empty, Loading, Pagination, SearchInput, Select, StatusBadge, Table, Toolbar } from "./ui";
import { errorMessage } from "@/lib/api";
import { date, fcfa, ORDER_STATUS, ORDER_TYPE, PAYMENT_STATUS } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import type { OrderRow, Paginated } from "@/lib/types";

const STATUS_OPTIONS: [string, string][] = [["", "Tous les statuts"], ...Object.entries(ORDER_STATUS).map(([k, [l]]) => [k, l] as [string, string])];

/** Liste commune aux commandes et aux réservations (mêmes filtres, mêmes interventions). */
export function OrdersTable({ kind }: { kind: "orders" | "reservations" }) {
  const { can } = useAuth();
  const { filters, set, setPage } = useFilters({ q: "", status: "", type: "", payment_status: "", from: "", to: "", expired: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<OrderRow>>(`/${kind}`, filters);
  const [editing, setEditing] = useState<OrderRow | null>(null);
  const manage = can(`${kind}.manage`);
  const detail = can("orders.view");
  const isRes = kind === "reservations";

  return (
    <>
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="N° de suivi, client…" />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={STATUS_OPTIONS} />
        {!isRes && <Select label="Type" value={filters.type} onChange={(v) => set("type", v)} options={[["", "Tous les types"], ["purchase", "Réservations (retrait)"], ["delivery", "Livraisons"]]} />}
        <Select label="Paiement" value={filters.payment_status} onChange={(v) => set("payment_status", v)} options={[["", "Tout paiement"], ["pending", "Non payé"], ["paid", "Payé"], ["refunded", "Remboursé"]]} />
        <input type="date" className="select" value={filters.from} onChange={(e) => set("from", e.target.value)} aria-label="Du" title="Du" />
        <input type="date" className="select" value={filters.to} onChange={(e) => set("to", e.target.value)} aria-label="Au" title="Au" />
        {isRes && (
          <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm">
            <input type="checkbox" className="size-4 accent-brand" checked={filters.expired === "1"} onChange={(e) => set("expired", e.target.checked ? "1" : "")} />
            Expirées seulement
          </label>
        )}
      </Toolbar>

      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title={isRes ? "Aucune réservation" : "Aucune commande"}>Modifiez les filtres ou la recherche.</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["N° de suivi", "Client", "Pharmacie(s)", ...(isRes ? [] : ["Type"]), "Art.", "Total / paiement", "Statut", "Date", ""]}>
              {data.data.map((o) => (
                <tr key={o.id}>
                  <td className="td font-mono text-[13px] whitespace-nowrap">
                    {detail ? (
                      <Link href={`/admin/orders/${o.id}`} className="link">
                        {o.tracking_number ?? `#${o.id}`}
                      </Link>
                    ) : (
                      (o.tracking_number ?? `#${o.id}`)
                    )}
                  </td>
                  <td className="td">
                    {o.client?.name ?? "—"}
                    <p className="text-xs text-muted">{o.client?.email}</p>
                  </td>
                  <td className="td">{o.pharmacies.map((p) => p.name).join(", ") || "—"}</td>
                  {!isRes && <td className="td whitespace-nowrap">{ORDER_TYPE[o.order_type] ?? o.order_type}</td>}
                  <td className="td tabular-nums">{o.items_count}</td>
                  <td className="td whitespace-nowrap tabular-nums">
                    {fcfa(o.total)}
                    <div className="mt-1">
                      <StatusBadge map={PAYMENT_STATUS} value={o.payment_status} />
                    </div>
                  </td>
                  <td className="td">
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge map={ORDER_STATUS} value={o.status} />
                      {o.expired && <Badge tone="red">Expirée</Badge>}
                    </span>
                  </td>
                  <td className="td whitespace-nowrap text-muted" title={date(o.created_at, true)}>{date(o.created_at)}</td>
                  <td className="td text-right">
                    {manage && !["cancelled", "delivered"].includes(o.status) && (
                      <button type="button" className="btn btn-secondary h-8 px-3 text-xs" onClick={() => setEditing(o)}>
                        Intervenir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>

      {editing && <StatusDialog order={editing} kind={kind} initial={editing.status === "pending" ? "confirmed" : undefined} onClose={() => setEditing(null)} />}
    </>
  );
}
