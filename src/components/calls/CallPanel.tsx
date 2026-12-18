"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { CallReportForm } from "@/components/crm/forms";
import { Alert, Badge, Card, Dl, Field, Loading, Modal, SearchInput, StatusBadge } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { CALL_STATUS, duration, OUTCOME_TONE, STAGES, type CallRow, type CrmRow, type Stage } from "@/lib/crm";
import { ago, date, ORDER_STATUS, TICKET_STATUS } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import type { Paginated } from "@/lib/types";
import { CallButton } from "./CallButton";

type Detail = {
  call: CallRow & { ended_at: string | null; missed_reason: string | null; ticket_id: number | null };
  account: { id: number; name: string; stage: Stage; contact_name: string | null; city: string | null; last_contact_at: string | null; owner: string | null } | null;
  shop: { id: number; name: string; account_status: string } | null;
  client: { id?: number; name?: string; orders: { id: number; tracking_number: string | null; status: string; created_at: string }[] } | null;
  tickets: { id: number; reference: string; subject: string; status: string }[];
  previous: CallRow[];
};

export const callTitle = (c: CallRow) => c.contact_label ?? c.contact_display ?? "Numéro masqué";

/** Détail d'un appel : qui appelle, historique, compte rendu, suites à donner. */
export function CallPanel({ id, onClose }: { id: number; onClose: () => void }) {
  const { can } = useAuth();
  const { data, error, isPending } = useApi<Detail>(`/calls/${id}`);
  const handled = useAction<Record<string, never>>("post", `/calls/${id}/handled`);
  const [dialog, setDialog] = useState<null | "report" | "link" | "ticket">(null);
  if (isPending) return <Card><Loading /></Card>;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const c = data.call;
  const over = !["ringing", "answered"].includes(c.status);
  const toCallBack = c.direction === "inbound" && ["missed", "voicemail"].includes(c.status) && !c.handled_at;

  return (
    <Card
      title={callTitle(c)}
      actions={
        <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={onClose}>
          Fermer
        </button>
      }
    >
      <div className="space-y-4 text-[13px]">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge map={CALL_STATUS} value={c.status} />
          <span className="text-muted">
            {c.direction === "inbound" ? "Reçu" : "Émis"} le {date(c.started_at, true)}
            {c.staff && ` · ${c.staff}`}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <CallButton number={c.contact_number} label={toCallBack ? "Rappeler" : "Appeler"} />
          {(over || c.status === "answered") && (
            <button type="button" className="btn btn-primary" onClick={() => setDialog("report")}>
              {c.report ? "Modifier le compte rendu" : "Compte rendu"}
            </button>
          )}
          {toCallBack && (
            <button type="button" className="btn btn-ghost" disabled={handled.isPending} onClick={() => handled.mutate({})}>
              Marquer traité
            </button>
          )}
        </div>
        <Dl
          rows={[
            ["Numéro", c.contact_display ?? "Masqué"],
            ["Durée", duration(c.duration)],
            ...(data.account ? ([["Fiche", <Link key="a" className="link" href={`/admin/crm/${data.account.id}`}>{data.account.name}</Link>], ["Étape", <StatusBadge key="s" map={STAGES} value={data.account.stage} />], ["Dernier contact", ago(data.account.last_contact_at)]] as [string, React.ReactNode][]) : []),
            ...(data.shop ? ([["Pharmacie", <Link key="p" className="link" href={`/admin/pharmacies/${data.shop.id}`}>{data.shop.name}</Link>]] as [string, React.ReactNode][]) : []),
            ...(data.client?.id ? ([["Client", <Link key="c" className="link" href={`/admin/users/${data.client.id}`}>{data.client.name}</Link>]] as [string, React.ReactNode][]) : []),
          ]}
        />
        {(c.report || c.outcome) && (
          <div className="rounded-md bg-chip px-3 py-2">
            {c.outcome && <Badge tone={OUTCOME_TONE[c.outcome] ?? "gray"}>{c.outcome.replace("_", " ")}</Badge>}
            {c.report && <p className="mt-1 whitespace-pre-line">{c.report}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {!c.crm_account_id && !c.user_id && c.contact_number && can("crm.manage") && (
            <>
              <Link href={`/admin/crm?numero=${encodeURIComponent(`+${c.contact_number}`)}`} className="btn btn-secondary">
                Nouvelle fiche
              </Link>
              {over && (
                <button type="button" className="btn btn-secondary" onClick={() => setDialog("link")}>
                  Rattacher à une fiche
                </button>
              )}
            </>
          )}
          {c.ticket_id && can("support.view") ? (
            <Link href={`/admin/support?ticket=${c.ticket_id}`} className="btn btn-secondary">
              Voir la demande
            </Link>
          ) : (
            !c.ticket_id &&
            can("support.manage") &&
            (over || c.status === "answered") && (
              <button type="button" className="btn btn-secondary" onClick={() => setDialog("ticket")}>
                Créer une demande d’assistance
              </button>
            )
          )}
        </div>
        {!!data.client?.orders.length && (
          <Lines title="Dernières commandes" rows={data.client.orders.map((o) => ({ key: o.id, href: `/admin/orders/${o.id}`, label: o.tracking_number ?? `Commande #${o.id}`, badge: <StatusBadge map={ORDER_STATUS} value={o.status} /> }))} />
        )}
        {data.tickets.length > 0 && <Lines title="Demandes d’assistance" rows={data.tickets.map((t) => ({ key: t.id, href: `/admin/support?ticket=${t.id}`, label: t.subject, badge: <StatusBadge map={TICKET_STATUS} value={t.status} /> }))} />}
        {data.previous.length > 0 && (
          <Lines title="Appels précédents" rows={data.previous.map((p) => ({ key: p.id, href: `/admin/telephonie?appel=${p.id}`, label: `${date(p.started_at, true)}${p.staff ? ` · ${p.staff}` : ""}`, badge: <StatusBadge map={CALL_STATUS} value={p.status} /> }))} />
        )}
      </div>
      {dialog === "report" && <CallReportForm callId={id} title={callTitle(c)} linked={!!c.crm_account_id} initial={c} onClose={() => setDialog(null)} />}
      {dialog === "link" && <LinkDialog callId={id} onClose={() => setDialog(null)} />}
      {dialog === "ticket" && <TicketDialog callId={id} onClose={() => setDialog(null)} />}
    </Card>
  );
}

function Lines({ title, rows }: { title: string; rows: { key: number; href: string; label: string; badge: React.ReactNode }[] }) {
  return (
    <div>
      <p className="eyebrow mb-1">{title}</p>
      <ul className="divide-y divide-line rounded-md border border-line">
        {rows.map((r) => (
          <li key={r.key}>
            <Link href={r.href} className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-chip/50">
              <span className="min-w-0 truncate">{r.label}</span>
              {r.badge}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LinkDialog({ callId, onClose }: { callId: number; onClose: () => void }) {
  const [q, setQ] = useState("");
  const { data } = useApi<Paginated<CrmRow>>("/crm/accounts", { q, per_page: 8 });
  const link = useAction<{ account_id: number }>("post", `/calls/${callId}/link`);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Rattacher à une fiche" onClose={onClose}>
      <SearchInput value={q} onChange={setQ} placeholder="Nom de la pharmacie…" />
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <ul className="mt-3 divide-y divide-line rounded-md border border-line">
        {(data?.data ?? []).map((a) => (
          <li key={a.id}>
            <button type="button" className="w-full px-3 py-2 text-left text-[13px] hover:bg-chip" disabled={link.isPending} onClick={() => link.mutateAsync({ account_id: a.id }).then(onClose, (e) => setError(errorMessage(e)))}>
              <span className="font-medium">{a.name}</span>
              <span className="block text-xs text-muted">{[a.contact_name, a.city].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
        {data?.data.length === 0 && <li className="px-3 py-4 text-center text-[13px] text-muted">Aucune fiche</li>}
      </ul>
    </Modal>
  );
}

const CATEGORIES = { technique: "Problème technique", commande: "Commande / réservation", compte: "Compte et accès", abonnement: "Abonnement", catalogue: "Catalogue et stocks", autre: "Autre" };

function TicketDialog({ callId, onClose }: { callId: number; onClose: () => void }) {
  const [form, setForm] = useState({ subject: "", category: "commande", priority: "normale", message: "" });
  const create = useAction<typeof form>("post", `/calls/${callId}/ticket`);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Demande d’assistance" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          create.mutateAsync(form).then(onClose, (err) => setError(errorMessage(err)));
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="Sujet">
          <input className="input" required minLength={4} maxLength={200} autoFocus value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Catégorie">
            <select className="select w-full" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORIES).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priorité">
            <select className="select w-full" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="basse">Basse</option>
              <option value="normale">Normale</option>
              <option value="haute">Haute</option>
            </select>
          </Field>
        </div>
        <Field label="Demande">
          <textarea className="input" rows={4} required minLength={10} maxLength={5000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" disabled={create.isPending}>
            {create.isPending ? "Création…" : "Créer la demande"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
