"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PharmaciesMap } from "@/components/maps/PharmaciesMap";
import { Alert, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { ACCOUNT, date, num, VERIFICATION } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import type { Paginated, Pharmacy } from "@/lib/types";
import { CertifiedTag } from "@/components/Certification";
import { EnrollPharmacy } from "@/components/EnrollPharmacy";
import { useAuth } from "@/components/AuthProvider";
import { Plus } from "lucide-react";

type Response = Paginated<Pharmacy> & { counts: Record<string, number> };

export default function PharmaciesPage() {
  const router = useRouter();
  const { filters, set, setPage } = useFilters({ q: "", verification: "", account: "", certified: "" });
  const { data, error, isPending, isFetching } = useApi<Response>("/pharmacies", filters);
  const c = data?.counts ?? {};
  const toTreat = (c.pending ?? 0) + (c.documents_requested ?? 0);
  const [map, setMap] = useState(false);
  const [enroll, setEnroll] = useState(false);
  const { can } = useAuth();

  return (
    <>
      <PageHeader
        title="Pharmacies"
        subtitle={toTreat > 0 ? `${toTreat} dossier${toTreat > 1 ? "s" : ""} à traiter.` : "Inscription, validation et suspension des pharmacies partenaires."}
        actions={
          can("pharmacies.validate") && (
            <button type="button" className="btn btn-primary" onClick={() => setEnroll(true)}>
              <Plus size={16} /> Inscrire une pharmacie
            </button>
          )
        }
      />
      {enroll && <EnrollPharmacy onClose={() => setEnroll(false)} />}

      <Tabs
        value={filters.verification}
        onChange={(v) => set("verification", v)}
        tabs={[
          ["", "Toutes"],
          ["pending", `En attente (${num(c.pending ?? 0)})`],
          ["documents_requested", `Documents demandés (${num(c.documents_requested ?? 0)})`],
          ["verified", `Validées (${num(c.verified ?? 0)})`],
          ["rejected", `Refusées (${num(c.rejected ?? 0)})`],
        ]}
      />

      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom, responsable, e-mail…" />
        <Select label="État du compte" value={filters.account} onChange={(v) => set("account", v)} options={[["", "Tous les comptes"], ["active", "Actives"], ["suspended", "Suspendues"]]} />
        <Select label="Certification" value={filters.certified} onChange={(v) => set("certified", v)} options={[["", "Certifiées ou non"], ["1", "Certifiées"], ["0", "Non certifiées"]]} />
        <button type="button" className={`btn ${map ? "btn-primary" : "btn-secondary"}`} onClick={() => setMap((v) => !v)} aria-pressed={map}>
          {map ? "Masquer la carte" : "Voir sur la carte"}
        </button>
      </Toolbar>
      {map && data && (
        <div className="mb-4">
          <PharmaciesMap pharmacies={data.data} />
          <p className="mt-2 text-xs text-muted">{data.data.filter((p) => p.latitude != null).length} pharmacie(s) placée(s) sur {data.data.length} affichée(s).</p>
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
          <Empty title="Aucune pharmacie">Modifiez les filtres ou la recherche.</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["Pharmacie", "Responsable", "Ville", "Téléphone", "Produits", "Vérification", "Compte", "Inscrite le"]}>
              {data.data.map((p) => (
                <tr key={p.id} className="cursor-pointer hover:bg-paper/60" onClick={() => router.push(`/admin/pharmacies/${p.id}`)}>
                  <td className="td">
                    <Link href={`/admin/pharmacies/${p.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {p.name}
                    </Link>{" "}
                    <CertifiedTag at={p.certified_at} />
                    {p.neighborhood && <p className="text-xs text-muted">{p.neighborhood}</p>}
                  </td>
                  <td className="td">
                    {p.owner?.name ?? "—"}
                    <p className="text-xs text-muted">{p.owner?.email}</p>
                  </td>
                  <td className="td">{p.city ?? "—"}</td>
                  <td className="td whitespace-nowrap">{p.phone ?? "—"}</td>
                  <td className="td tabular-nums">{num(p.products_count)}</td>
                  <td className="td">
                    <StatusBadge map={VERIFICATION} value={p.verification_status} />
                  </td>
                  <td className="td">
                    <StatusBadge map={ACCOUNT} value={p.account_status} />
                  </td>
                  <td className="td whitespace-nowrap text-muted">{date(p.created_at)}</td>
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
