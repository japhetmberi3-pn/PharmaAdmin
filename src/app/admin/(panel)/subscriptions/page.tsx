"use client";

import { useState } from "react";
import { BadgeCheck, Check, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CertifiedTag } from "@/components/Certification";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, SearchInput, Select, Stat, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date, fcfa, months, num, SUBSCRIPTION_STATUS } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Paginated, Plan, SubscriptionRow } from "@/lib/types";

type ListData = Paginated<SubscriptionRow> & { counts: Record<string, number>; expiring: number; to_verify: number; revenue_month: number; without: { id: number; name: string; certified_at: string | null }[] };
type PlansData = { plans: (Plan & { is_default?: boolean })[]; methods: Record<string, string>; certification_threshold: number; default_plan_id: number | null };

/** Abonnements des pharmacies (§13) : offres, activation, renouvellement, échéances, paiements. */
export default function SubscriptionsPage() {
  const { can } = useAuth();
  const manage = can("subscriptions.manage");
  const [tab, setTab] = useState<"subscriptions" | "plans">("subscriptions");
  const plans = useApi<PlansData>("/subscription-plans");

  return (
    <>
      <PageHeader
        title="Abonnements"
        subtitle={`Dès qu’une pharmacie est certifiée (${plans.data?.certification_threshold ?? 50} produits en vente), elle reçoit automatiquement un abonnement sur l’offre « attribuée à la certification ». Vous gérez ensuite avec elle le paiement, le renouvellement et le changement d’offre.`}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["subscriptions", "Abonnements"],
          ["plans", "Offres et tarifs"],
        ]}
      />
      {tab === "subscriptions" && <Subscriptions manage={manage} plans={plans.data} />}
      {tab === "plans" && <Plans manage={manage} data={plans.data} loading={plans.isPending} />}
    </>
  );
}

function Subscriptions({ manage, plans }: { manage: boolean; plans?: PlansData }) {
  const { filters, set, setPage } = useFilters({ q: "", status: "", expiring: "" });
  const { data, error, isPending, isFetching } = useApi<ListData>("/subscriptions", filters);
  const [creating, setCreating] = useState(false);
  const [renew, setRenew] = useState<SubscriptionRow | null>(null);
  const [status, setStatus] = useState<{ s: SubscriptionRow; to: "active" | "suspended" | "cancelled" } | null>(null);
  const change = useAction<{ status: string; reason: string }>("patch", `/subscriptions/${status?.s.id}/status`);

  return (
    <>
      {data && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Abonnements actifs" value={num(data.counts.active ?? 0)} hint={`${num(data.counts.suspended ?? 0)} suspendu(s) · ${num(data.counts.expired ?? 0)} expiré(s)`} />
          <Stat label="Échéances sous 15 jours" value={num(data.expiring)} hint={<button type="button" className="link" onClick={() => set("expiring", "1")}>Voir</button>} />
          <Stat label="Encaissé ce mois" value={fcfa(data.revenue_month)} />
          <Stat label="Pharmacies sans abonnement" value={num(data.without.length)} />
        </div>
      )}
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Pharmacie…" />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Tous les statuts"], ...Object.entries(SUBSCRIPTION_STATUS).map(([k, [l]]) => [k, l] as [string, string])]} />
        <label className="flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3 text-[13px] shadow-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={filters.expiring === "1"} onChange={(e) => set("expiring", e.target.checked ? "1" : "")} />
          Échéance sous 15 jours
        </label>
        {manage && (
          <button type="button" className="btn btn-primary ml-auto" onClick={() => setCreating(true)} disabled={!plans}>
            <Plus size={15} /> Activer un abonnement
          </button>
        )}
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucun abonnement">Créez une offre, puis activez un abonnement pour une pharmacie.</Empty>
        ) : (
          <>
            <Table busy={isFetching} head={["Pharmacie", "Offre", "Statut", "Échéance", "Dernier paiement", "Total payé", manage ? "" : ""]}>
              {data.data.map((s) => (
                <tr key={s.id}>
                  <td className="td">
                    <span className="font-medium">{s.shop?.name ?? "—"}</span> <CertifiedTag at={s.shop?.certified_at} />
                  </td>
                  <td className="td">
                    {s.plan?.name}
                    <p className="text-xs text-muted">
                      {fcfa(s.plan?.price)} / {months(s.plan?.duration_months ?? 1)}
                    </p>
                  </td>
                  <td className="td">
                    <StatusBadge map={SUBSCRIPTION_STATUS} value={s.status} />
                    {s.suspension_reason && <p className="mt-1 max-w-[200px] text-xs text-muted">{s.suspension_reason}</p>}
                  </td>
                  <td className="td whitespace-nowrap">
                    {date(s.ends_at)}
                    {["active", "suspended"].includes(s.status) && <p className={`text-xs ${s.days_left < 0 ? "text-red-700" : s.days_left <= 15 ? "text-amber-800" : "text-muted"}`}>{s.days_left < 0 ? `dépassée de ${-s.days_left} j` : `dans ${s.days_left} j`}</p>}
                  </td>
                  <td className="td whitespace-nowrap text-muted">{s.last_payment ? `${fcfa(s.last_payment.amount)} · ${s.last_payment.method} · ${date(s.last_payment.paid_at)}` : "—"}</td>
                  <td className="td whitespace-nowrap tabular-nums">{fcfa(s.total_paid)}</td>
                  <td className="td">
                    {manage && s.status !== "cancelled" && (
                      <div className="flex flex-wrap justify-end gap-1">
                        <button type="button" className="btn btn-secondary h-8 px-2.5 text-xs" onClick={() => setRenew(s)}>
                          <RefreshCw size={13} /> Renouveler
                        </button>
                        {s.status === "active" && (
                          <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setStatus({ s, to: "suspended" })}>
                            Suspendre
                          </button>
                        )}
                        {s.status === "suspended" && (
                          <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setStatus({ s, to: "active" })}>
                            Réactiver
                          </button>
                        )}
                        <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs text-red-700" onClick={() => setStatus({ s, to: "cancelled" })}>
                          Résilier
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

      {creating && data && plans && <Activate plans={plans} without={data.without} onClose={() => setCreating(false)} />}
      {renew && plans && <Renew sub={renew} methods={plans.methods} onClose={() => setRenew(null)} />}
      {status && (
        <ReasonDialog
          title={{ active: "Réactiver", suspended: "Suspendre", cancelled: "Résilier" }[status.to] + ` l’abonnement de ${status.s.shop?.name}`}
          description={status.to === "cancelled" ? "Un abonnement résilié ne peut plus être renouvelé : il faudra en activer un nouveau." : undefined}
          confirmLabel={{ active: "Réactiver", suspended: "Suspendre", cancelled: "Résilier" }[status.to]}
          danger={status.to !== "active"}
          minLength={3}
          onConfirm={(reason) => change.mutateAsync({ status: status.to, reason })}
          onClose={() => setStatus(null)}
        />
      )}
    </>
  );
}

function PaymentFields({ f, setF, methods, errors, optional }: { f: { amount: string; method: string; reference: string }; setF: (v: { amount: string; method: string; reference: string }) => void; methods: Record<string, string>; errors: Record<string, string>; optional?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label={optional ? "Montant payé (facultatif)" : "Montant payé (FCFA)"} error={errors.amount}>
        <input className="input" type="number" min={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required={!optional} />
      </Field>
      <Field label="Moyen de paiement" error={errors.method}>
        <select className="select w-full" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
          {Object.entries(methods).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Référence" error={errors.reference}>
        <input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="N° de transaction" />
      </Field>
    </div>
  );
}

function Activate({ plans, without, onClose }: { plans: PlansData; without: ListData["without"]; onClose: () => void }) {
  const active = plans.plans.filter((p) => p.active);
  const [shopId, setShopId] = useState("");
  const [planId, setPlanId] = useState(String(active[0]?.id ?? ""));
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const plan = active.find((p) => String(p.id) === planId);
  const [pay, setPay] = useState({ amount: plan ? String(plan.price) : "", method: "especes", reference: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", "/subscriptions");
  const shop = without.find((s) => String(s.id) === shopId);
  const blocked = !!shop && !shop.certified_at;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({ shop_id: Number(shopId), plan_id: Number(planId), started_at: start, ...(pay.amount ? { amount: Number(pay.amount), method: pay.method, reference: pay.reference || null } : {}) });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Activer un abonnement" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Pharmacie" error={errors.shop_id}>
            <select className="select w-full" value={shopId} onChange={(e) => setShopId(e.target.value)} required>
              <option value="">Choisir…</option>
              {without.map((s) => (
                <option key={s.id} value={s.id} disabled={!s.certified_at}>
                  {s.name}
                  {s.certified_at ? " ✓ certifiée" : " (non certifiée)"}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Offre" error={errors.plan_id}>
            <select
              className="select w-full"
              value={planId}
              onChange={(e) => {
                setPlanId(e.target.value);
                const p = active.find((x) => String(x.id) === e.target.value);
                if (p) setPay({ ...pay, amount: String(p.price) });
              }}
              required
            >
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {fcfa(p.price)} / {months(p.duration_months)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Début" error={errors.started_at}>
            <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </Field>
        </div>
        <p className="text-xs text-muted">Les pharmacies certifiées reçoivent leur abonnement automatiquement. Cette activation manuelle sert pour un cas particulier (pharmacie certifiée dont l’abonnement a été résilié, autre offre…). Seules les pharmacies certifiées ({plans.certification_threshold} produits en vente) peuvent être abonnées.</p>
        {blocked && <Alert>Cette pharmacie n’est pas encore certifiée.</Alert>}
        <PaymentFields f={pay} setF={setPay} methods={plans.methods} errors={errors} optional />
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending || blocked || !active.length}>
            Activer
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Renew({ sub, methods, onClose }: { sub: SubscriptionRow; methods: Record<string, string>; onClose: () => void }) {
  const [pay, setPay] = useState({ amount: String(sub.plan?.price ?? ""), method: "especes", reference: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", `/subscriptions/${sub.id}/renew`);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({ amount: Number(pay.amount), method: pay.method, reference: pay.reference || null });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={`Renouveler — ${sub.shop?.name}`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">
          {sub.plan?.name} : une période de {months(sub.plan?.duration_months ?? 1)} est ajoutée à partir du {date(sub.days_left > 0 ? sub.ends_at : new Date().toISOString())}.
        </p>
        <PaymentFields f={pay} setF={setPay} methods={methods} errors={errors} />
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            Enregistrer le paiement et renouveler
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Plans({ manage, data, loading }: { manage: boolean; data?: PlansData; loading: boolean }) {
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  if (loading) return <Loading />;
  if (!data) return <Alert>Offres indisponibles.</Alert>;

  return (
    <>
      {manage && (
        <Toolbar>
          <button type="button" className="btn btn-primary ml-auto" onClick={() => setEditing("new")}>
            <Plus size={15} /> Nouvelle offre
          </button>
        </Toolbar>
      )}
      {data.plans.length === 0 ? (
        <Card>
          <Empty title="Aucune offre">Créez une offre et cochez « Attribuée à la certification » : chaque pharmacie certifiée la recevra automatiquement.</Empty>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.plans.map((p) => (
            <div key={p.id} className={`panel flex flex-col p-4 ${p.active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  {p.description && <p className="text-xs text-muted">{p.description}</p>}
                </div>
                {!p.active && <Badge>Désactivée</Badge>}
              </div>
              <p className="mt-3 text-xl font-semibold tabular-nums">
                {fcfa(p.price)} <span className="text-[13px] font-normal text-muted">/ {months(p.duration_months)}</span>
              </p>
              {p.id === data.default_plan_id && (
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand">
                  <BadgeCheck size={13} /> Attribuée automatiquement à la certification ({data.certification_threshold} produits)
                </p>
              )}
              <ul className="mt-3 flex-1 space-y-1 text-[13px]">
                {(p.features ?? []).map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Check size={14} className="mt-0.5 shrink-0 text-brand" /> {f}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                <span>{num(p.subscribers ?? 0)} pharmacie(s) abonnée(s)</span>
                {manage && (
                  <button type="button" className="link" onClick={() => setEditing(p)}>
                    Modifier
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <PlanEditor plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PlanEditor({ plan, onClose }: { plan: (Plan & { is_default?: boolean }) | null; onClose: () => void }) {
  const [f, setF] = useState({
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    price: plan ? String(plan.price) : "",
    duration_months: String(plan?.duration_months ?? 1),
    features: (plan?.features ?? []).join("\n"),
    active: plan?.active ?? true,
    is_default: plan?.is_default ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>(plan ? "patch" : "post", plan ? `/subscription-plans/${plan.id}` : "/subscription-plans");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({
        name: f.name,
        description: f.description || null,
        price: Number(f.price),
        duration_months: Number(f.duration_months),
        features: f.features.split("\n").map((x) => x.trim()).filter(Boolean),
        active: f.active,
        is_default: f.is_default,
      });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={plan ? `Modifier « ${plan.name} »` : "Nouvelle offre"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Nom" error={errors.name}>
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </Field>
          <Field label="Tarif (FCFA)" error={errors.price}>
            <input className="input" type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required />
          </Field>
          <Field label="Période" error={errors.duration_months}>
            <select className="select w-full" value={f.duration_months} onChange={(e) => setF({ ...f, duration_months: e.target.value })}>
              {[1, 3, 6, 12].map((m) => (
                <option key={m} value={m}>
                  {m === 12 ? "Annuelle" : m === 1 ? "Mensuelle" : `${m} mois`}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Description" error={errors.description}>
          <input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <Field label="Fonctionnalités incluses (une par ligne)" error={errors.features}>
          <textarea className="input" rows={5} value={f.features} onChange={(e) => setF({ ...f, features: e.target.value })} placeholder={"Fiche publique et carte\nRéservations en ligne\nBack-office de l’officine"} />
        </Field>
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" className="size-4 accent-brand" checked={f.is_default} onChange={(e) => setF({ ...f, is_default: e.target.checked })} />
          Attribuée automatiquement à la certification (une seule offre)
        </label>
        {plan && (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" className="size-4 accent-brand" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
            Offre proposée (décochée : plus de nouvelle souscription)
          </label>
        )}
        {plan && <p className="text-xs text-muted">Un nouveau tarif s’applique aux prochains renouvellements, pas aux paiements déjà enregistrés.</p>}
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  );
}

