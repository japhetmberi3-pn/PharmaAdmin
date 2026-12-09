"use client";

import { Alert, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Table, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, date } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import { officineApi, useShopId } from "@/lib/officine";
import type { Paginated } from "@/lib/types";

type Entry = { id: number; actor_name: string | null; actor_role: string | null; action: string; target_label: string | null; reason: string | null; created_at: string };

/** Journal de l'officine : opérations des employés (et de MUZAYA) dans cet espace. Non modifiable. */
export default function OfficineActivity() {
  const shopId = useShopId();
  const { filters, set, setPage } = useFilters({ q: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Entry>>(officineApi(shopId, "/activity"), filters);

  return (
    <>
      <PageHeader title="Journal de l’officine" subtitle="Toutes les opérations faites dans cet espace, avec leur auteur. Le journal ne peut pas être modifié." />
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Auteur, action, élément, motif…" />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucune opération" />
        ) : (
          <>
            <Table busy={isFetching} head={["Date", "Auteur", "Rôle", "Action", "Élément", "Motif"]}>
              {data.data.map((e) => (
                <tr key={e.id}>
                  <td className="td whitespace-nowrap text-muted">{date(e.created_at, true)}</td>
                  <td className="td">{e.actor_name ?? "—"}</td>
                  <td className="td text-muted">{e.actor_role ?? "—"}</td>
                  <td className="td font-medium">{action(e.action)}</td>
                  <td className="td text-muted">{e.target_label ?? "—"}</td>
                  <td className="td max-w-[280px] text-muted">{e.reason ?? "—"}</td>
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
