"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ReplyBox, Thread, type ThreadMessage } from "@/components/support/Thread";
import { Alert, Badge, Card, Empty, Loading, PageHeader, Pagination, SearchInput, Select, Stat, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { ago, date, num, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Admin, Paginated } from "@/lib/types";
import { useOpenFromQuery } from "@/lib/linkParam";

type Ticket = {
  id: number;
  reference: string;
  subject: string;
  category: string;
  category_label: string;
  priority: string;
  status: string;
  requester_name: string;
  requester_email?: string | null;
  assigned_to: number | null;
  assigned_name: string | null;
  source: "officine" | "pharmacie" | "utilisateur";
  shop: { id: number; name: string } | null;
  created_at: string;
  last_message_at: string | null;
  messages?: (ThreadMessage & { internal: boolean })[];
};
type ListData = Paginated<Ticket> & { counts: Record<string, number>; categories: Record<string, string>; feedback_new: number };
type Feedback = { id: number; name: string | null; email: string | null; type: string; rating: number | null; message: string; page: string | null; status: string; admin_reply: string | null; created_at: string };

const FEEDBACK_STATUS: Record<string, [string, "amber" | "blue" | "green"]> = { new: ["Nouveau", "amber"], in_progress: ["En cours", "blue"], resolved: ["Traité", "green"] };

/** Support : tickets des pharmacies et des utilisateurs, retours envoyés depuis le site. */
export default function SupportPage() {
  const [tab, setTab] = useState<"tickets" | "feedback">("tickets");
  const list = useApi<ListData>("/support", { per_page: 1 });
  return (
    <>
      <PageHeader title="Support" subtitle="Demandes d’assistance des officines (back-office) et des utilisateurs du site. Les notes internes ne sont jamais visibles du demandeur." />
      <Tabs value={tab} onChange={setTab} tabs={[["tickets", "Tickets"], ["feedback", `Retours du site${list.data?.feedback_new ? ` (${list.data.feedback_new})` : ""}`]]} />
      {tab === "tickets" ? <Tickets /> : <FeedbackList />}
    </>
  );
}

function Tickets() {
  const { can, user } = useAuth();
  const manage = can("support.manage");
  const { filters, set, setPage } = useFilters({ q: "", status: "pending", category: "", priority: "", mine: "" });
  const { data, error, isPending, isFetching } = useApi<ListData>("/support", filters);
  const [open, setOpen] = useState<number | null>(null);
  useOpenFromQuery("ticket", setOpen);

  return (
    <>
      {data && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Ouverts" value={num(data.counts.open ?? 0)} />
          <Stat label="En cours" value={num(data.counts.in_progress ?? 0)} />
          <Stat label="En attente du demandeur" value={num(data.counts.waiting ?? 0)} />
          <Stat label="Résolus" value={num((data.counts.resolved ?? 0) + (data.counts.closed ?? 0))} />
        </div>
      )}
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Référence, sujet, demandeur…" />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["pending", "À traiter"], ["", "Tous"], ...Object.entries(TICKET_STATUS).map(([k, [l]]) => [k, l] as [string, string])]} />
        <Select label="Catégorie" value={filters.category} onChange={(v) => set("category", v)} options={[["", "Toutes catégories"], ...Object.entries(data?.categories ?? {})]} />
        <Select label="Priorité" value={filters.priority} onChange={(v) => set("priority", v)} options={[["", "Toutes priorités"], ...Object.entries(TICKET_PRIORITY).map(([k, [l]]) => [k, l] as [string, string])]} />
        <label className="flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3 text-[13px] shadow-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={filters.mine === "1"} onChange={(e) => set("mine", e.target.checked ? "1" : "")} /> Mes tickets
        </label>
      </Toolbar>
      <div className={`grid gap-4 ${open ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]" : ""}`}>
        <Card padded={false}>
          {isPending ? (
            <Loading />
          ) : error || !data ? (
            <div className="p-4">
              <Alert>{errorMessage(error)}</Alert>
            </div>
          ) : data.data.length === 0 ? (
            <Empty title={filters.status === "pending" ? "Aucune demande à traiter" : "Aucun ticket"}>
              Les demandes arrivent ici quand une officine écrit depuis « Assistance PharmaConnect » (son espace dans le back-office) ou qu’un utilisateur écrit depuis la page « Assistance » du site PharmaConnect.
            </Empty>
          ) : (
            <>
              <Table busy={isFetching} head={["Ticket", "Demandeur", "Catégorie", "Priorité", "Statut", "Attribué à", "Activité"]}>
                {data.data.map((t) => (
                  <tr key={t.id} className={`cursor-pointer ${open === t.id ? "bg-brand-soft/60" : ""}`} onClick={() => setOpen(t.id)}>
                    <td className="td">
                      <span className="font-mono text-[11px] text-muted">{t.reference}</span>
                      <p className="font-medium">{t.subject}</p>
                    </td>
                    <td className="td">
                      {t.requester_name}
                      <p className="text-xs text-muted">{t.source === "utilisateur" ? "Site PharmaConnect" : t.shop?.name ?? "Officine"}</p>
                    </td>
                    <td className="td">{t.category_label}</td>
                    <td className="td">
                      <StatusBadge map={TICKET_PRIORITY} value={t.priority} />
                    </td>
                    <td className="td">
                      <StatusBadge map={TICKET_STATUS} value={t.status} />
                    </td>
                    <td className="td text-muted">{t.assigned_name ?? "—"}</td>
                    <td className="td whitespace-nowrap text-muted">{ago(t.last_message_at)}</td>
                  </tr>
                ))}
              </Table>
              <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
            </>
          )}
        </Card>
        {open && <TicketPanel id={open} manage={manage} meId={user?.id ?? 0} onClose={() => setOpen(null)} />}
      </div>
    </>
  );
}

function TicketPanel({ id, manage, meId, onClose }: { id: number; manage: boolean; meId: number; onClose: () => void }) {
  const { data, error, isPending, refetch } = useApi<{ ticket: Ticket }>(`/support/${id}`);
  const admins = useApi<Admin[]>(manage ? "/administrators" : null);
  const update = useAction<Record<string, unknown>>("patch", `/support/${id}`);
  const t = data?.ticket;

  if (isPending) return <Card><Loading /></Card>;
  if (error || !t) return <Alert>{errorMessage(error)}</Alert>;

  return (
    <Card
      title={
        <span>
          <span className="font-mono text-[11px] text-muted">{t.reference}</span> {t.subject}
        </span>
      }
      actions={
        <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={onClose}>
          Fermer
        </button>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px] text-muted">
        <Badge>{t.category_label}</Badge>
        <span>
          {t.requester_name}
          {t.requester_email && ` · ${t.requester_email}`} · ouvert le {date(t.created_at, true)}
        </span>
      </div>
      {manage && (
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          <select className="select" value={t.status} onChange={(e) => update.mutateAsync({ status: e.target.value })} aria-label="Statut">
            {Object.entries(TICKET_STATUS).map(([k, [l]]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <select className="select" value={t.priority} onChange={(e) => update.mutateAsync({ priority: e.target.value })} aria-label="Priorité">
            {Object.entries(TICKET_PRIORITY).map(([k, [l]]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <select className="select" value={t.assigned_to ?? ""} onChange={(e) => update.mutateAsync({ assigned_to: e.target.value ? Number(e.target.value) : null })} aria-label="Attribué à">
            <option value="">Non attribué</option>
            <option value={meId}>Moi</option>
            {(admins.data ?? []).filter((a) => a.active && a.id !== meId).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="max-h-[50vh] overflow-y-auto pr-1">
        <Thread messages={t.messages ?? []} />
      </div>
      {manage && (
        <div className="mt-4 border-t border-line pt-3">
          <ReplyBox
            allowInternal
            disabled={t.status === "closed" ? "Ticket fermé : rouvrez-le (statut) pour répondre." : null}
            onSend={async (body, internal) => {
              await api.post(`/support/${id}/reply`, { body, internal });
              await refetch();
            }}
          />
        </div>
      )}
    </Card>
  );
}

function FeedbackList() {
  const { can } = useAuth();
  const manage = can("support.manage");
  const { filters, set, setPage } = useFilters({ status: "new", type: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Feedback>>("/support-feedback", filters);
  const update = useAction<{ id: number; status?: string; admin_reply?: string }>("patch", (v) => `/support-feedback/${v.id}`);

  return (
    <>
      <Toolbar>
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["new", "Nouveaux"], ["in_progress", "En cours"], ["resolved", "Traités"], ["", "Tous"]]} />
        <Select label="Type" value={filters.type} onChange={(v) => set("type", v)} options={[["", "Tous types"], ["plainte", "Plaintes"], ["bug", "Bugs"], ["suggestion", "Suggestions"], ["compliment", "Compliments"], ["autre", "Autres"]]} />
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun retour" />
        ) : (
          <>
            <Table busy={isFetching} head={["Date", "Auteur", "Type", "Note", "Message", "Statut", ""]}>
              {data.data.map((f) => (
                <tr key={f.id}>
                  <td className="td whitespace-nowrap text-muted">{date(f.created_at)}</td>
                  <td className="td">
                    {f.name ?? "Anonyme"}
                    <p className="text-xs text-muted">{f.email}</p>
                  </td>
                  <td className="td capitalize">{f.type}</td>
                  <td className="td">{f.rating ? `${f.rating}/5` : "—"}</td>
                  <td className="td max-w-[380px]">
                    <p className="line-clamp-3 whitespace-pre-line">{f.message}</p>
                    {f.admin_reply && <p className="mt-1 text-xs text-brand">Réponse : {f.admin_reply}</p>}
                  </td>
                  <td className="td">
                    <Badge tone={FEEDBACK_STATUS[f.status]?.[1] ?? "gray"}>{FEEDBACK_STATUS[f.status]?.[0] ?? f.status}</Badge>
                  </td>
                  <td className="td">
                    {manage && f.status !== "resolved" && (
                      <div className="flex justify-end gap-1">
                        {f.status === "new" && (
                          <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => update.mutateAsync({ id: f.id, status: "in_progress" })}>
                            Prendre en charge
                          </button>
                        )}
                        <button type="button" className="btn btn-secondary h-8 px-2.5 text-xs" onClick={() => update.mutateAsync({ id: f.id, status: "resolved" })}>
                          Marquer traité
                        </button>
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
    </>
  );
}
