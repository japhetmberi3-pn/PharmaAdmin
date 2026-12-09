"use client";

import Link from "next/link";
import { Bars, Breakdown, TrendArea } from "@/components/charts";
import { Alert, Badge, Card, Loading, PageHeader, Stat } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, ago, fcfa, num, ORDER_STATUS, PAYMENT_METHOD } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Month = { month: string; label: string; clients: number; pharmacies: number; orders: number; revenue: number };
type Dashboard = {
  kpis: {
    clients: number;
    pharmacies: number;
    pharmacies_verified: number;
    pharmacies_pending: number;
    pharmacies_suspended: number;
    pharmacies_active: number;
    pharmacies_placed: number;
    pharmacies_certified: number;
    certification_threshold: number;
    reservations_expired: number;
    orders: number;
    reservations: number;
    revenue: number;
    commissions: number | null;
    subscriptions_active: number | null;
    subscriptions_expiring: number;
    subscriptions_revenue_month: number;
    couriers_active: number | null;
    complaints_pending: number;
  };
  charts: {
    months: Month[];
    orders_by_status: Record<string, number>;
    payment_methods: Record<string, number>;
    pharmacy_activity: { id: number; name: string; orders: number }[];
  };
  recent: { source: string; at: string; actor: string | null; event: string; type: string | null; label: string | null }[];
};

const LATER = "Module prévu dans une prochaine version";

export default function DashboardPage() {
  const { data, error, isPending } = useApi<Dashboard>("/dashboard");

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  const { kpis, charts } = data;
  const n = (v: number) => num(v);

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue d’ensemble de l’activité de PharmaConnect." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Clients inscrits" value={num(kpis.clients)} />
        <Stat
          label="Pharmacies"
          value={num(kpis.pharmacies)}
          hint={
            <>
              {num(kpis.pharmacies_verified)} validées ·{" "}
              <Link href="/admin/pharmacies" className="link">
                {num(kpis.pharmacies_pending)} à traiter
              </Link>{" "}
              · {num(kpis.pharmacies_suspended)} suspendues
            </>
          }
        />
        <Stat label="Commandes" value={num(kpis.orders)} hint={`dont ${num(kpis.reservations)} réservations`} />
        <Stat label="Chiffre d’affaires (commandes terminées)" value={fcfa(kpis.revenue)} />
        <Stat label="Pharmacies actives" value={num(kpis.pharmacies_active)} hint={`${num(kpis.pharmacies_placed)} placées sur la carte`} />
        <Stat label="Pharmacies certifiées" value={num(kpis.pharmacies_certified)} hint={<Link href="/admin/pharmacies" className="link">Au moins {kpis.certification_threshold} produits en vente</Link>} />
        <Stat label="Réservations à libérer" value={num(kpis.reservations_expired)} hint="Non confirmées depuis plus de 48 h (libérées automatiquement)" />
        <Stat label="Réclamations en attente" value={num(kpis.complaints_pending)} hint="Retours reçus non traités" />
        <Stat label="Commissions" value={kpis.commissions === null ? "—" : fcfa(kpis.commissions)} hint={kpis.commissions === null ? LATER : undefined} />
        <Stat
          label="Abonnements actifs"
          value={num(kpis.subscriptions_active)}
          hint={
            <Link href="/admin/subscriptions" className="link">
              {num(kpis.subscriptions_expiring)} échéance(s) sous 15 j · {fcfa(kpis.subscriptions_revenue_month)} ce mois
            </Link>
          }
        />
        <Stat label="Livreurs actifs" value={kpis.couriers_active === null ? "—" : num(kpis.couriers_active)} hint={kpis.couriers_active === null ? LATER : undefined} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Chiffre d’affaires mensuel (FCFA, commandes terminées)">
          <TrendArea data={charts.months} x="label" y="revenue" format={fcfa} />
        </Card>
        <Card title="Commandes par mois">
          <Bars data={charts.months} x="label" y="orders" format={(v) => `${n(v)} commande${v > 1 ? "s" : ""}`} height={240} />
        </Card>
        <Card title="Nouveaux clients par mois">
          <Bars data={charts.months} x="label" y="clients" format={(v) => `${n(v)} client${v > 1 ? "s" : ""}`} />
        </Card>
        <Card title="Nouvelles pharmacies par mois">
          <Bars data={charts.months} x="label" y="pharmacies" format={(v) => `${n(v)} pharmacie${v > 1 ? "s" : ""}`} />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Commandes par statut">
          <Breakdown rows={Object.entries(charts.orders_by_status).map(([k, v]) => ({ label: ORDER_STATUS[k]?.[0] ?? k, value: Number(v) }))} />
        </Card>
        <Card title="Moyens de paiement utilisés">
          <Breakdown rows={Object.entries(charts.payment_methods).map(([k, v]) => ({ label: PAYMENT_METHOD[k] ?? k, value: Number(v) }))} />
        </Card>
        <Card title="Pharmacies les plus actives (30 jours)">
          <Breakdown rows={charts.pharmacy_activity.map((p) => ({ label: p.name, value: Number(p.orders) }))} format={(v) => `${n(v)} cde${v > 1 ? "s" : ""}`} />
        </Card>
      </div>

      <Card title="Activité récente" className="mt-4" actions={<Link href="/admin/audit-logs" className="link text-sm">Tout le journal</Link>}>
        {data.recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Aucune activité enregistrée.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.recent.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
                <Badge tone={r.source === "back-office" ? "lime" : "gray"}>{r.source}</Badge>
                <span className="font-medium">{action(r.event)}</span>
                {r.type && <span className="text-muted">{r.type}</span>}
                {r.label && <span className="min-w-0 truncate text-muted">· {r.label}</span>}
                <span className="ml-auto text-xs whitespace-nowrap text-muted">
                  {r.actor ?? "Système"} · {ago(r.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
