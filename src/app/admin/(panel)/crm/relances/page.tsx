"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { CallButton } from "@/components/calls/CallButton";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { CompleteForm, RescheduleForm, useCrmOptions } from "@/components/crm/forms";
import { Alert, Card, Empty, Loading, PageHeader, Pagination, Select, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { STAGES, type Followup, type Stage } from "@/lib/crm";
import { date, num } from "@/lib/format";
import { useApi, useFilters } from "@/lib/hooks";
import { useQueryParam } from "@/lib/linkParam";
import type { Paginated } from "@/lib/types";

type Row = Followup & { account: { id: number; name: string; phone: string | null; phone_e164: string | null; city: string | null; stage: Stage } };
type Data = Paginated<Row> & { counts: { overdue: number; today: number; upcoming: number } };
type Scope = "overdue" | "today" | "upcoming" | "done";
const SCOPES: Scope[] = ["overdue", "today", "upcoming", "done"];
const EMPTY: Record<Scope, string> = { overdue: "Aucune relance en retard", today: "Rien d’autre de prévu aujourd’hui", upcoming: "Aucune relance à venir", done: "Aucune relance terminée" };

const endOfDay = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 0);
  return d.toISOString();
};

/** Relances commerciales : en retard, du jour, à venir, terminées. */
export default function FollowupsPage() {
  const { can } = useAuth();
  const options = useCrmOptions();
  const [dayEnd] = useState(endOfDay);
  const { filters, set, setPage } = useFilters<{ scope: string; assigned_to: string }>({ scope: "today", assigned_to: "" });
  const scope = filters.scope as Scope;
  useQueryParam("vue", (v) => SCOPES.includes(v as Scope) && set("scope", v));
  const { data, error, isPending, isFetching } = useApi<Data>("/crm/followups", { ...filters, day_end: dayEnd });
  const [dialog, setDialog] = useState<{ kind: "complete" | "reschedule"; row: Row } | null>(null);
  const n = (v?: number) => (v === undefined ? "" : ` (${num(v)})`);
  const manage = can("crm.manage");

  return (
    <>
      <PageHeader title="Relances" />
      <Tabs<Scope>
        value={scope}
        onChange={(v) => set("scope", v)}
        tabs={[
          ["overdue", <span key="o" className={data?.counts.overdue ? "text-red-700" : ""}>{`En retard${n(data?.counts.overdue)}`}</span>],
          ["today", `Aujourd’hui${n(data?.counts.today)}`],
          ["upcoming", `À venir${n(data?.counts.upcoming)}`],
          ["done", "Terminées"],
        ]}
      />
      {!!options?.staff.length && (
        <Toolbar>
          <Select label="Commercial" value={filters.assigned_to} onChange={(v) => set("assigned_to", v)} options={[["", "Tous les commerciaux"], ...options.staff.map((s) => [String(s.id), s.name] as [string, string])]} />
        </Toolbar>
      )}
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title={EMPTY[scope]} />
        ) : (
          <>
            <Table busy={isFetching} head={[scope === "done" ? "Faite le" : "Prévue le", "Pharmacie", "Action", "Étape", "Commercial", ""]}>
              {data.data.map((f) => (
                <tr key={f.id}>
                  <td className={`td whitespace-nowrap ${scope === "overdue" ? "font-medium text-red-700" : ""}`}>{date(scope === "done" ? f.done_at : f.due_at, true)}</td>
                  <td className="td">
                    <Link href={`/admin/crm/${f.account.id}`} className="font-medium hover:underline">
                      {f.account.name}
                    </Link>
                    <p className="text-xs text-muted">{[f.account.city, f.account.phone].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="td max-w-[320px]">
                    {options?.followup_types[f.type] ?? f.type}
                    {(f.result ?? f.note) && <p className="text-xs text-muted">{f.result ?? f.note}</p>}
                  </td>
                  <td className="td">
                    <StatusBadge map={STAGES} value={f.account.stage} />
                  </td>
                  <td className="td text-muted">{f.assignee?.name ?? "—"}</td>
                  <td className="td">
                    {f.status === "pending" && (
                      <div className="flex justify-end gap-1">
                        <CallButton compact number={f.account.phone_e164 ?? f.account.phone} />
                        {manage && (
                          <>
                            <WhatsAppButton compact account={{ ...f.account, contact_name: null }} />
                            <button type="button" className="btn btn-primary h-8 px-2.5 text-xs" onClick={() => setDialog({ kind: "complete", row: f })}>
                              Terminer
                            </button>
                            <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setDialog({ kind: "reschedule", row: f })}>
                              Reporter
                            </button>
                          </>
                        )}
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
      {dialog?.kind === "complete" && <CompleteForm followupId={dialog.row.id} title={dialog.row.account.name} onClose={() => setDialog(null)} />}
      {dialog?.kind === "reschedule" && <RescheduleForm followupId={dialog.row.id} onClose={() => setDialog(null)} />}
    </>
  );
}
