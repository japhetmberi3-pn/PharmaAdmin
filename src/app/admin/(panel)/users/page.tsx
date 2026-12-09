"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { Alert, Badge, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { ago, date, num, USER_ROLE } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import type { Paginated, PlatformUser } from "@/lib/types";

export default function UsersPage() {
  const router = useRouter();
  const { filters, set, setPage } = useFilters({ q: "", role: "", status: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<PlatformUser>>("/users", filters);

  return (
    <>
      <PageHeader title="Utilisateurs" subtitle="Clients, pharmaciens et administrateurs du site PharmaConnect." />
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom ou e-mail…" />
        <Select label="Type de compte" value={filters.role} onChange={(v) => set("role", v)} options={[["", "Tous les profils"], ["client", "Clients"], ["vendeur", "Pharmaciens"], ["admin", "Admins du site"]]} />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Tous les statuts"], ["active", "Actifs"], ["suspended", "Suspendus"]]} />
      </Toolbar>

      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun utilisateur">Modifiez les filtres ou la recherche.</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["Utilisateur", "Profil", "Pharmacie", "Commandes", "Statut", "Dernière activité", "Inscrit le"]}>
              {data.data.map((u) => (
                <tr key={u.id} className="cursor-pointer hover:bg-paper/60" onClick={() => router.push(`/admin/users/${u.id}`)}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} src={u.profile_photo_url} />
                      <div className="min-w-0">
                        <Link href={`/admin/users/${u.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                          {u.name}
                        </Link>
                        <p className="truncate text-xs text-muted">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="td">
                    <StatusBadge map={USER_ROLE} value={u.role} />
                  </td>
                  <td className="td">{u.shop?.name ?? <span className="text-muted">—</span>}</td>
                  <td className="td tabular-nums">{num(u.orders_count)}</td>
                  <td className="td">{u.suspended_at ? <Badge tone="red">Suspendu</Badge> : <Badge tone="green">Actif</Badge>}</td>
                  <td className="td whitespace-nowrap text-muted">{ago(u.last_seen_at)}</td>
                  <td className="td whitespace-nowrap text-muted">{date(u.created_at)}</td>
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
