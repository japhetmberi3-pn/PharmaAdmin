"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Changes } from "@/components/History";
import { Alert, Badge, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, date } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import type { LoginLog, Paginated } from "@/lib/types";

type Entry = {
  id: number;
  actor_name: string | null;
  action?: string;
  event?: string;
  target_type?: string | null;
  target_id?: number | null;
  target_label?: string | null;
  auditable_type?: string | null;
  auditable_id?: number | null;
  auditable_label?: string | null;
  reason?: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
};

type Source = "backoffice" | "logins" | "platform";

export default function AuditPage() {
  const { filters, set, setPage } = useFilters({ source: "backoffice" as Source, q: "", from: "", to: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Entry & LoginLog>>("/audit", filters);
  const [open, setOpen] = useState<number | null>(null);
  const src = filters.source;

  return (
    <>
      <PageHeader title="Journal d’activité" subtitle="Traçabilité complète : actions de l’équipe, connexions au back-office et opérations sur la plateforme. Le journal ne peut pas être modifié." />
      <Tabs<Source>
        value={src}
        onChange={(v) => {
          set("source", v);
          setOpen(null);
        }}
        tabs={[["backoffice", "Actions du back-office"], ["logins", "Connexions au back-office"], ["platform", "Plateforme PharmaConnect"]]}
      />
      <Toolbar>
        <SearchInput key={src} value={filters.q} onChange={(v) => set("q", v)} placeholder={src === "logins" ? "Adresse e-mail…" : "Auteur, action, élément, motif…"} />
        <input type="date" className="select" value={filters.from} onChange={(e) => set("from", e.target.value)} aria-label="Du" title="Du" />
        <input type="date" className="select" value={filters.to} onChange={(e) => set("to", e.target.value)} aria-label="Au" title="Au" />
      </Toolbar>

      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucune entrée">Aucune activité ne correspond à ces critères.</Empty>
        ) : (
          <>
            {src === "logins" ? (
              <Table busy={isFetching} head={["Date", "E-mail", "Résultat", "Adresse IP", "Navigateur"]}>
                {data.data.map((l) => (
                  <tr key={l.id}>
                    <td className="td whitespace-nowrap text-muted">{date(l.created_at, true)}</td>
                    <td className="td">{l.email}</td>
                    <td className="td">{l.success ? <Badge tone="green">Réussie</Badge> : <Badge tone="red">Échec · {l.reason ?? "refusée"}</Badge>}</td>
                    <td className="td font-mono text-[13px]">{l.ip ?? "—"}</td>
                    <td className="td max-w-[320px] truncate text-muted" title={l.user_agent ?? ""}>
                      {l.user_agent ?? "—"}
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Table busy={isFetching} head={["", "Date", "Auteur", "Action", "Élément", src === "backoffice" ? "Motif" : "Adresse IP"]}>
                {data.data.map((e) => {
                  const type = e.target_type ?? e.auditable_type;
                  const label = e.target_label ?? e.auditable_label;
                  const hasChanges = !!(e.old_values || e.new_values);
                  const expanded = open === e.id;
                  return (
                    <Fragment key={e.id}>
                      <tr className={hasChanges ? "cursor-pointer hover:bg-paper/60" : ""} onClick={() => hasChanges && setOpen(expanded ? null : e.id)}>
                        <td className="td w-8 pr-0 text-muted">{hasChanges && (expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />)}</td>
                        <td className="td whitespace-nowrap text-muted">{date(e.created_at, true)}</td>
                        <td className="td">{e.actor_name ?? "Système"}</td>
                        <td className="td font-medium">{action(e.action ?? e.event ?? "")}</td>
                        <td className="td text-muted">
                          {type} {label ? `· ${label}` : (e.target_id ?? e.auditable_id) ? `#${e.target_id ?? e.auditable_id}` : ""}
                        </td>
                        <td className="td max-w-[320px] text-muted">{src === "backoffice" ? (e.reason ?? "—") : <span className="font-mono text-[13px]">{e.ip ?? "—"}</span>}</td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td />
                          <td className="td pt-0" colSpan={5}>
                            <div className="rounded-xl bg-chip px-4 py-3">
                              <Changes old={e.old_values} next={e.new_values} />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </Table>
            )}
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
