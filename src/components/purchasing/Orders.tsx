"use client";

import { useState } from "react";
import { Alert, Badge, Card, Empty, Loading, Pagination, SearchInput, Select, StatusBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { useOpenFromQuery } from "@/lib/linkParam";
import { officineApi } from "@/lib/officine";
import { PURCHASE_STATUS, type PurchaseOrderRow } from "@/lib/purchasing";
import type { Paginated } from "@/lib/types";
import { OrderPanel } from "./OrderPanel";

export function Orders({ shopId, manage }: { shopId: number; manage: boolean }) {
  const [filters, setFilters] = useState({ status: "open", q: "", page: 1 });
  const list = useApi<Paginated<PurchaseOrderRow>>(officineApi(shopId, "/purchase-orders"), { ...filters, status: filters.status === "all" ? "" : filters.status });
  const [open, setOpen] = useState<number | null>(null);
  useOpenFromQuery("order", setOpen);

  return (
    <Card padded={false}>
      <div className="border-b border-line p-4">
        <Toolbar>
          <SearchInput value={filters.q} onChange={(q) => setFilters({ ...filters, q, page: 1 })} placeholder="Référence BC-…" />
          <Select
            label="Statut"
            value={filters.status}
            onChange={(status) => setFilters({ ...filters, status, page: 1 })}
            options={[["open", "En cours"], ["draft", "Brouillons"], ["ordered", "Commandées"], ["partial", "Reçues en partie"], ["received", "Reçues"], ["cancelled", "Annulées"], ["all", "Toutes"]]}
          />
        </Toolbar>
      </div>
      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <div className="p-5"><Alert>{errorMessage(list.error)}</Alert></div>
      ) : !list.data?.data.length ? (
        <Empty title="Aucune commande">{manage ? "Cliquez sur « Nouvelle commande » pour commander auprès d’un fournisseur." : "Aucune commande fournisseur pour ce filtre."}</Empty>
      ) : (
        <>
          <Table head={["Référence", "Fournisseur", "Statut", "Produits", "Total", "Livraison prévue", "Créée"]} busy={list.isFetching}>
            {list.data.data.map((o) => (
              <tr key={o.id} className={`cursor-pointer hover:bg-chip/60 ${open === o.id ? "bg-brand-soft/60" : ""}`} onClick={() => setOpen(o.id)}>
                <td className="td font-mono text-sm font-medium">{o.reference}</td>
                <td className="td">{o.supplier?.name ?? "—"}</td>
                <td className="td"><StatusBadge map={PURCHASE_STATUS} value={o.status} /></td>
                <td className="td text-sm">{o.items_count}</td>
                <td className="td text-sm whitespace-nowrap">{fcfa(o.total)}</td>
                <td className="td text-sm whitespace-nowrap">
                  {o.expected_at ? date(o.expected_at) : "—"} {o.late && <Badge tone="red">En retard</Badge>}
                </td>
                <td className="td text-xs whitespace-nowrap text-muted">{date(o.created_at)} · {o.created_by}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={list.data.current_page} lastPage={list.data.last_page} total={list.data.total} from={list.data.from} to={list.data.to} onPage={(page) => setFilters({ ...filters, page })} />
        </>
      )}
      {open && <OrderPanel shopId={shopId} id={open} manage={manage} onClose={() => setOpen(null)} />}
    </Card>
  );
}
