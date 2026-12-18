"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarClock, Download, FileUp, Plus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccountForm, useCrmOptions } from "@/components/crm/forms";
import { ImportFile } from "@/components/crm/ImportFile";
import { Performance } from "@/components/crm/Performance";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { downloadPdf as downloadFile } from "@/lib/cash";
import { errorMessage } from "@/lib/api";
import { HEALTH, isLate, STAGES, type CrmOptions, type CrmRow, type Stage } from "@/lib/crm";
import { ago, date } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import { useQueryParam } from "@/lib/linkParam";
import type { Paginated } from "@/lib/types";

type Tab = "pipeline" | "prospects" | "partners" | "performance";

/** CRM commercial : suivi des prospects par étape, liste, pharmacies partenaires et résultats. */
export default function CrmPage() {
  const router = useRouter();
  const { can } = useAuth();
  const [tab, setTab] = useState<Tab>("pipeline");
  // Numéro d'un appelant inconnu, transmis par « Nouvelle fiche » (null : formulaire fermé).
  const [creating, setCreating] = useState<string | null>(null);
  useQueryParam("numero", setCreating);
  const options = useCrmOptions();
  const [importing, setImporting] = useState(false);

  return (
    <>
      <PageHeader
        title="CRM"
        actions={
          <>
            {can("crm.supervise") && (
              <button type="button" className="btn btn-secondary" onClick={() => setImporting(true)}>
                <FileUp size={16} /> Importer
              </button>
            )}
            {can("crm.manage") && (
              <button type="button" className="btn btn-primary" onClick={() => setCreating("")}>
                <Plus size={16} /> Nouveau prospect
              </button>
            )}
          </>
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[["pipeline", "Étapes"], ["prospects", "Prospects"], ["partners", "Pharmacies partenaires"], ["performance", "Performances"]]} />
      {tab === "pipeline" && <Pipeline options={options} />}
      {(tab === "prospects" || tab === "partners") && <List key={tab} kind={tab} options={options} />}
      {tab === "performance" && <Performance />}
      {importing && <ImportFile options={options} onClose={() => setImporting(false)} />}
      {creating !== null && <AccountForm phone={creating} onClose={() => setCreating(null)} onCreated={(id) => router.push(`/admin/crm/${id}`)} />}
    </>
  );
}

function OwnerSelect({ options, value, onChange }: { options?: CrmOptions; value: string; onChange: (v: string) => void }) {
  if (!options?.staff.length) return null;
  return <Select label="Commercial" value={value} onChange={onChange} options={[["", "Tous les commerciaux"], ["none", "Sans responsable"], ...options.staff.map((s) => [String(s.id), s.name] as [string, string])]} />;
}

/* ---------- Étapes ---------- */

function Pipeline({ options }: { options?: CrmOptions }) {
  const { can } = useAuth();
  const manage = can("crm.manage");
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState("");
  const { data, error, isPending } = useApi<{ columns: { stage: Stage; label: string; count: number; accounts: CrmRow[] }[] }>("/crm/pipeline", { q, owner });
  const move = useAction<{ id: number; stage: Stage; reason?: string }>("post", (v) => `/crm/accounts/${v.id}/stage`);
  const [over, setOver] = useState<Stage | null>(null);
  const [stopping, setStopping] = useState<CrmRow | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const drop = (stage: Stage, id: number) => {
    setOver(null);
    setMoveError(null);
    const row = data?.columns.flatMap((c) => c.accounts).find((a) => a.id === id);
    if (!row || row.stage === stage) return;
    if (stage === "arrete") setStopping(row);
    else move.mutateAsync({ id, stage }).catch((e) => setMoveError(errorMessage(e)));
  };

  return (
    <>
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Nom, responsable, ville, téléphone…" />
        <OwnerSelect options={options} value={owner} onChange={setOwner} />
      </Toolbar>
      {moveError && (
        <div className="mb-4">
          <Alert>{moveError}</Alert>
        </div>
      )}
      {isPending ? (
        <Loading />
      ) : error || !data ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
          {data.columns.map((c) => (
            <section
              key={c.stage}
              aria-label={c.label}
              className={`flex w-[250px] shrink-0 flex-col rounded-lg border bg-chip/60 ${over === c.stage ? "border-brand" : "border-line"}`}
              onDragOver={(e) => {
                if (!manage) return;
                e.preventDefault();
                setOver(c.stage);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                drop(c.stage, Number(e.dataTransfer.getData("text/plain")));
              }}
            >
              <h2 className="flex min-h-12 items-center justify-between gap-2 px-3 py-2 text-[12px] font-semibold">
                {c.label}
                <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-muted tabular-nums">{c.count}</span>
              </h2>
              <ul className="min-h-24 flex-1 space-y-2 px-2 pb-2">
                {c.accounts.map((a) => (
                  <li key={a.id} draggable={manage} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(a.id))} className={manage ? "cursor-grab" : ""}>
                    <Link href={`/admin/crm/${a.id}`} draggable={false} className="block rounded-md border border-line bg-white p-2.5 hover:border-brand/50">
                      <p className="text-[13px] font-medium">{a.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">{[a.contact_name, a.city].filter(Boolean).join(" · ") || "—"}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {a.next_followup_at && (
                          <span className={`inline-flex items-center gap-1 ${isLate(a.next_followup_at) ? "font-medium text-red-700" : "text-muted"}`}>
                            <CalendarClock size={12} /> {date(a.next_followup_at)}
                          </span>
                        )}
                        {a.unanswered_count > 0 && <span className="text-amber-800">{a.unanswered_count} sans réponse</span>}
                      </div>
                      {!!options?.staff.length && <p className="mt-1.5 text-[11px] text-muted">{a.owner?.name ?? "Sans responsable"}</p>}
                    </Link>
                  </li>
                ))}
                {c.count > c.accounts.length && <li className="px-1 text-[11px] text-muted">+ {c.count - c.accounts.length} autres dans la liste</li>}
              </ul>
            </section>
          ))}
        </div>
      )}
      {stopping && (
        <ReasonDialog
          title={`Arrêter le suivi de ${stopping.name}`}
          confirmLabel="Confirmer"
          danger
          minLength={3}
          placeholder="Pourquoi le partenariat est suspendu ou abandonné"
          onConfirm={(reason) => move.mutateAsync({ id: stopping.id, stage: "arrete", reason })}
          onClose={() => setStopping(null)}
        />
      )}
    </>
  );
}

/* ---------- Liste ---------- */

function List({ kind, options }: { kind: "prospects" | "partners"; options?: CrmOptions }) {
  const router = useRouter();
  const { can } = useAuth();
  const { filters, set, setPage } = useFilters({ q: "", stage: "", owner: "", attention: "", archived: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<CrmRow>>("/crm/accounts", { ...filters, kind });
  const importShops = useAction<Record<string, never>>("post", "/crm/import-pharmacies");
  const partners = kind === "partners";
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const exportList = () => {
    setExporting(true);
    const params = { q: filters.q, stage: filters.stage, owner: filters.owner, attention: filters.attention, archived: filters.archived, kind };
    downloadFile("/crm/accounts/export", params, `crm-${partners ? "partenaires" : "prospects"}.csv`)
      .catch((e) => toast(errorMessage(e)))
      .finally(() => setExporting(false));
  };

  return (
    <>
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom, responsable, ville, téléphone…" />
        <Select label="Étape" value={filters.stage} onChange={(v) => set("stage", v)} options={[["", "Toutes les étapes"], ...Object.entries(STAGES).map(([k, [l]]) => [k, l] as [string, string])]} />
        <Select label="À surveiller" value={filters.attention} onChange={(v) => set("attention", v)} options={[["", "Tout"], ["overdue", "Relance en retard"], ["no_response", "Sans réponse"], ["unplanned", "Aucune relance prévue"], ...(partners ? ([["at_risk", "En baisse ou inactive"]] as [string, string][]) : [])]} />
        <OwnerSelect options={options} value={filters.owner} onChange={(v) => set("owner", v)} />
        {can("crm.supervise") && <Select label="Archives" value={filters.archived} onChange={(v) => set("archived", v)} options={[["", "Actives"], ["1", "Archivées"]]} />}
        {partners && can("crm.supervise") && (
          <button type="button" className="btn btn-secondary" disabled={importShops.isPending} onClick={() => importShops.mutate({})}>
            {importShops.isPending ? "Import…" : "Importer les pharmacies inscrites"}
          </button>
        )}
        <button type="button" className="btn btn-secondary ml-auto" disabled={exporting} onClick={exportList}>
          <Download size={16} /> {exporting ? "Export…" : "Exporter (Excel)"}
        </button>
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title={partners ? "Aucune pharmacie partenaire" : "Aucun prospect"} />
        ) : (
          <>
            <Table busy={isFetching} head={["Pharmacie", "Téléphone", partners ? "Activité" : "Étape", "Dernier contact", "Prochaine relance", "Commercial"]}>
              {data.data.map((a) => (
                <tr key={a.id} className="cursor-pointer" onClick={() => router.push(`/admin/crm/${a.id}`)}>
                  <td className="td">
                    <Link href={`/admin/crm/${a.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {a.name}
                    </Link>
                    <p className="text-xs text-muted">{[a.contact_name, a.city].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="td whitespace-nowrap">{a.phone ?? "—"}</td>
                  <td className="td whitespace-nowrap">
                    {partners && a.stage === "actif" ? (
                      <>
                        {a.health ? <StatusBadge map={HEALTH} value={a.health} /> : <span className="text-muted">—</span>}
                        {a.activity_at && <p className="text-xs text-muted">{ago(a.activity_at)}</p>}
                      </>
                    ) : (
                      <StatusBadge map={STAGES} value={a.stage} />
                    )}
                  </td>
                  <td className="td whitespace-nowrap text-muted">
                    {a.last_contact_at ? ago(a.last_contact_at) : "—"}
                    {a.unanswered_count > 0 && <p className="text-xs text-amber-800">{a.unanswered_count} sans réponse</p>}
                  </td>
                  <td className="td whitespace-nowrap">{a.next_followup_at ? isLate(a.next_followup_at) ? <Badge tone="red">{date(a.next_followup_at, true)}</Badge> : date(a.next_followup_at, true) : <span className="text-muted">—</span>}</td>
                  <td className="td text-muted">{a.owner?.name ?? "—"}</td>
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
