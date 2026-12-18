"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Archive, ArrowLeft, CalendarPlus, MessageSquarePlus, Pencil, Store } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CallButton } from "@/components/calls/CallButton";
import { WhatsAppButton } from "@/components/crm/WhatsAppButton";
import { AccountForm, ActivityForm, CompleteForm, FollowupForm, RescheduleForm, useCrmOptions } from "@/components/crm/forms";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Dl, Empty, Loading, PageHeader, StatusBadge } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { CALL_STATUS, duration, isLate, OUTCOME_TONE, STAGES, type Activity, type CrmAccount, type CrmOptions, HEALTH, type PartnerActivity, type Followup, type Stage } from "@/lib/crm";
import { ago, date, TICKET_STATUS } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";

type Detail = {
  account: CrmAccount;
  activity: PartnerActivity | null;
  shop: {
    id: number;
    name: string;
    account_status: string;
    verification_status: string;
  } | null;
  activities: Activity[];
  followups: Followup[];
  tickets: {
    id: number;
    reference: string;
    subject: string;
    status: string;
    created_at: string;
  }[];
};
type Dialog = null | "edit" | "activity" | "followup" | "stop" | { complete: Followup } | { reschedule: Followup };

/** Fiche d'un prospect ou d'une pharmacie partenaire. */
export default function CrmAccountPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data, error, isPending } = useApi<Detail>(`/crm/accounts/${id}`);
  const options = useCrmOptions();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [stageError, setStageError] = useState<string | null>(null);
  const stage = useAction<{ stage: Stage; reason?: string }>("post", `/crm/accounts/${id}/stage`);
  const assign = useAction<{ owner_id: number | null }>("post", `/crm/accounts/${id}/assign`);
  const archive = useAction<{ archived: boolean }>("post", `/crm/accounts/${id}/archive`);
  const cancel = useAction<{ id: number; cancel: true }>("patch", (v) => `/crm/followups/${v.id}`);

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  const a = data.account;
  const manage = can("crm.manage");
  const pending = data.followups.filter((f) => f.status === "pending");
  const close = () => setDialog(null);

  return (
    <>
      <Link href="/admin/crm" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> CRM
      </Link>
      <PageHeader
        title={a.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge map={STAGES} value={a.stage} />
            {a.archived_at && <Badge>Archivée</Badge>}
            <span>{a.owner ? `Suivi par ${a.owner.name}` : "Sans responsable"}</span>
          </span>
        }
        actions={
          <>
            <CallButton number={a.phone_e164 ?? a.phone} />
            {manage && (
              <>
                <WhatsAppButton account={a} />
                <button type="button" className="btn btn-primary" onClick={() => setDialog("activity")}>
                  <MessageSquarePlus size={16} /> Nouvel échange
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setDialog("followup")}>
                  <CalendarPlus size={16} /> Relance
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setDialog("edit")}>
                  <Pencil size={16} /> Modifier
                </button>
              </>
            )}
            {can("crm.supervise") && (
              <button type="button" className="btn btn-ghost" disabled={archive.isPending} onClick={() => archive.mutate({ archived: !a.archived_at })}>
                <Archive size={16} /> {a.archived_at ? "Restaurer" : "Archiver"}
              </button>
            )}
          </>
        }
      />

      {a.stage === "accepte" && !a.shop_id && (
        <div className="mb-4">
          <Alert tone="info">
            Partenariat accepté.{" "}
            {can("pharmacies.validate") ? (
              <Link href={`/admin/pharmacies/inscription?crm=${a.id}`} className="link">
                Inscrire la pharmacie
              </Link>
            ) : (
              "L’administration a été prévenue pour l’inscription."
            )}
          </Alert>
        </div>
      )}
      {a.closed_reason && (
        <div className="mb-4">
          <Alert>{a.closed_reason}</Alert>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="space-y-4">
          {manage && (
            <Card title="Suivi">
              <div className="space-y-3">
                <label className="block">
                  <span className="label">Étape</span>
                  <select
                    className="select w-full"
                    value={a.stage}
                    disabled={stage.isPending}
                    onChange={(e) => {
                      const next = e.target.value as Stage;
                      setStageError(null);
                      if (next === "arrete") setDialog("stop");
                      else stage.mutateAsync({ stage: next }).catch((err) => setStageError(errorMessage(err)));
                    }}
                  >
                    {Object.entries(STAGES).map(([k, [l]]) => (
                      <option key={k} value={k} disabled={k === "actif" && !a.shop_id}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                {stageError && <Alert>{stageError}</Alert>}
                {can("crm.supervise") && (
                  <label className="block">
                    <span className="label">Commercial</span>
                    <select
                      className="select w-full"
                      value={a.owner?.id ?? ""}
                      disabled={assign.isPending}
                      onChange={(e) =>
                        assign.mutate({
                          owner_id: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    >
                      <option value="">Sans responsable</option>
                      {a.owner && !options?.staff.some((s) => s.id === a.owner?.id) && <option value={a.owner.id}>{a.owner.name}</option>}
                      {options?.staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </Card>
          )}
          {data.activity && a.stage === "actif" && <ActivityCard activity={data.activity} health={a.health} />}
          <Card title="Coordonnées">
            <Dl
              rows={[
                ["Responsable", [a.contact_name, a.contact_role].filter(Boolean).join(", ") || null],
                ["Téléphone", [a.phone, a.phone2].filter(Boolean).join(" · ") || null],
                ["E-mail", a.email],
                ["Adresse", [a.address, a.neighborhood, a.city].filter((v, i, all) => v && all.indexOf(v) === i).join(", ") || null],
                ["Origine", a.source ? (options?.sources[a.source] ?? a.source) : null],
                ["Ajoutée le", date(a.created_at)],
                ["Partenaire depuis", a.integrated_at ? date(a.integrated_at) : null],
                ["Dernier contact", a.last_contact_at ? ago(a.last_contact_at) : null],
              ]}
            />
            {data.shop && can("pharmacies.view") && (
              <Link href={`/admin/pharmacies/${data.shop.id}`} className="btn btn-secondary mt-4 w-full">
                <Store size={16} /> Dossier de la pharmacie
              </Link>
            )}
          </Card>
          {a.observations && (
            <Card title="Observations">
              <p className="text-[13px] whitespace-pre-line">{a.observations}</p>
            </Card>
          )}
          {data.tickets.length > 0 && (
            <Card title="Demandes d’assistance" padded={false}>
              <ul className="divide-y divide-line">
                {data.tickets.map((t) => (
                  <li key={t.id}>
                    <Link href={`/admin/support?ticket=${t.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] hover:bg-chip/50">
                      <span className="min-w-0 truncate">{t.subject}</span>
                      <StatusBadge map={TICKET_STATUS} value={t.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <Card title={`Relances prévues (${pending.length})`} padded={false}>
            {pending.length === 0 ? (
              <p className="px-4 py-5 text-[13px] text-muted">Aucune relance prévue.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pending.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 text-[13px]">
                      <p className={`font-medium ${isLate(f.due_at) ? "text-red-700" : ""}`}>
                        {options?.followup_types[f.type] ?? f.type} · {date(f.due_at, true)}
                      </p>
                      {f.note && <p className="text-muted">{f.note}</p>}
                    </div>
                    {manage && (
                      <div className="flex gap-1">
                        <button type="button" className="btn btn-secondary h-8 px-2.5 text-xs" onClick={() => setDialog({ complete: f })}>
                          Terminer
                        </button>
                        <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setDialog({ reschedule: f })}>
                          Reporter
                        </button>
                        <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" disabled={cancel.isPending} onClick={() => cancel.mutate({ id: f.id, cancel: true })}>
                          Annuler
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Historique" padded={false}>
            {data.activities.length === 0 ? (
              <Empty title="Aucun échange" />
            ) : (
              <ol className="divide-y divide-line">
                {data.activities.map((x) => (
                  <HistoryLine key={x.id} x={x} options={options} />
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      {dialog === "edit" && <AccountForm account={a} onClose={close} />}
      {dialog === "activity" && <ActivityForm accountId={a.id} onClose={close} />}
      {dialog === "followup" && <FollowupForm accountId={a.id} onClose={close} />}
      {dialog === "stop" && (
        <ReasonDialog
          title="Suspendre ou abandonner le partenariat"
          confirmLabel="Confirmer"
          danger
          minLength={3}
          placeholder="Motif"
          onConfirm={(reason) => stage.mutateAsync({ stage: "arrete", reason })}
          onClose={close}
        />
      )}
      {dialog && typeof dialog === "object" && "complete" in dialog && <CompleteForm followupId={dialog.complete.id} title="Résultat de la relance" onClose={close} />}
      {dialog && typeof dialog === "object" && "reschedule" in dialog && <RescheduleForm followupId={dialog.reschedule.id} onClose={close} />}
    </>
  );
}

function HistoryLine({ x, options }: { x: Activity; options?: CrmOptions }) {
  const title =
    x.type === "etape"
      ? `${STAGES[x.meta?.to as Stage]?.[0] ?? "Étape modifiée"}`
      : x.type === "creation"
        ? "Fiche créée"
        : x.type === "attribution"
          ? "Attribution"
          : x.type === "alerte"
            ? "Alerte d’activité"
            : x.type === "whatsapp" && x.meta?.sent
            ? "Message WhatsApp envoyé"
            : x.call
              ? `Appel ${x.call.direction === "inbound" ? "reçu" : "émis"}`
              : (options?.activity_types[x.type] ?? x.type);
  return (
    <li className="px-4 py-3 text-[13px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{title}</span>
        {x.call && <StatusBadge map={CALL_STATUS} value={x.call.status} />}
        {!!x.call?.duration && <span className="text-xs text-muted">{duration(x.call.duration)}</span>}
        {x.outcome && <Badge tone={OUTCOME_TONE[x.outcome] ?? "gray"}>{options?.outcomes[x.outcome] ?? x.outcome}</Badge>}
        <span className="ml-auto text-xs text-muted">
          {x.staff_name && `${x.staff_name} · `}
          {date(x.occurred_at, true)}
        </span>
      </div>
      {x.body && <p className="mt-1 whitespace-pre-line text-ink/80">{x.body}</p>}
    </li>
  );
}

/** Ce que fait la pharmacie sur PharmaConnect : de quoi parler avec elle, et voir si elle décroche. */
function ActivityCard({ activity: x, health }: { activity: PartnerActivity; health: CrmAccount["health"] }) {
  const when = (v: string | null) => (v ? ago(v) : "Jamais");
  const trend = x.orders_prev_30d ? Math.round(((x.orders_30d - x.orders_prev_30d) / x.orders_prev_30d) * 100) : null;
  return (
    <Card title="Activité sur PharmaConnect" actions={health && <StatusBadge map={HEALTH} value={health} />}>
      <Dl
        rows={[
          ["Commandes (30 jours)", `${x.orders_30d}${trend !== null ? ` (${trend > 0 ? "+" : ""}${trend} % sur un mois)` : ""}`],
          ["Dernière commande", when(x.last_order_at)],
          ["Dernière vente au comptoir", when(x.last_sale_at)],
          ["Dernier mouvement de stock", when(x.last_stock_at)],
          ["Dernière connexion", when(x.last_seen_at)],
        ]}
      />
    </Card>
  );
}
