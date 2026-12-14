"use client";

import Link from "next/link";
import { Bars } from "@/components/charts";
import { Alert, Badge, Card, Loading, PageHeader, Stat } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, ago, fcfa, num } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { MOVEMENT_LABEL, officineApi, useOfficine, useShopId } from "@/lib/officine";
import { CertificationCard, type CertificationInfo } from "@/components/Certification";

type Data = {
  kpis: {
    products: number;
    available: number;
    out_of_stock: number;
    low_stock: number;
    expiring: number | null;
    expired: number | null;
    orders: number;
    orders_pending: number;
    sales: number;
    revenue: number | null;
    revenue_today: number | null;
    counter_sales_today: number | null;
    counter_total_today: number | null;
    cash_open: boolean;
  };
  certification: CertificationInfo;
  daily_receipts: { day: string; label: string; total: number }[] | null;
  movements: { id: number; product: string | null; change: number; new_stock: number; reason: string; actor: string | null; at: string }[] | null;
  staff_activity: { actor_name: string | null; actor_role: string | null; action: string; target_label: string | null; reason: string | null; created_at: string }[];
};

/** Tableau de bord de l'officine (§6) : adapté au rôle (finances et stocks selon les permissions). */
export default function OfficineDashboard() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  const { data, error, isPending } = useApi<Data>(officineApi(shopId, "/dashboard"));
  const base = `/admin/officine/${shopId}`;

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const k = data.kpis;

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle={ws.data ? `${ws.data.pharmacy.name} · ${ws.data.role?.name ?? ""}` : undefined} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CertificationCard info={data.certification} />
        {k.revenue !== null && <Stat label="Chiffre d’affaires (commandes remises)" value={fcfa(k.revenue)} hint={`Recettes du jour (commandes + caisse) : ${fcfa(k.revenue_today)}`} />}
        {k.counter_sales_today !== null && (
          <Stat
            label="Ventes au comptoir aujourd’hui"
            value={fcfa(k.counter_total_today)}
            hint={<Link href={`${base}/cash`} className="link">{num(k.counter_sales_today)} vente(s) · caisse {k.cash_open ? "ouverte" : "fermée"}</Link>}
          />
        )}
        <Stat label="Commandes" value={num(k.orders)} hint={<Link href={`${base}/orders`} className="link">{num(k.orders_pending)} à traiter</Link>} />
        <Stat label="Ventes (commandes remises)" value={num(k.sales)} />
        <Stat label="Produits disponibles" value={`${num(k.available)} / ${num(k.products)}`} hint={`${num(k.low_stock)} en stock faible`} />
        <Stat label="Produits en rupture" value={num(k.out_of_stock)} />
        {k.expiring !== null && (
          <Stat label="Lots proches de la péremption (90 j)" value={num(k.expiring)} hint={k.expired ? <span className="text-red-700">{num(k.expired)} lot(s) périmé(s) encore en rayon</span> : <Link href={`${base}/stock`} className="link">Voir les lots</Link>} />
        )}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {data.daily_receipts && (
          <Card title="Recettes journalières (14 jours, FCFA)">
            <Bars data={data.daily_receipts} x="label" y="total" format={fcfa} />
          </Card>
        )}
        {data.movements && (
          <Card title="Derniers mouvements de stock" actions={<Link href={`${base}/stock`} className="link text-sm">Tout voir</Link>}>
            {data.movements.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Aucun mouvement.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {data.movements.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="font-medium">{m.product ?? "—"}</span> <span className="text-muted">· {MOVEMENT_LABEL[m.reason] ?? m.reason}</span>
                      <span className="block text-xs text-muted">
                        {m.actor ?? "Système"} · {ago(m.at)}
                      </span>
                    </span>
                    <span className={`shrink-0 font-medium tabular-nums ${m.change > 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {m.change > 0 ? "+" : ""}
                      {m.change} → {m.new_stock}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <Card title="Activité de l’équipe" className="mt-4">
        {data.staff_activity.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Aucune action enregistrée dans le back-office pour cette officine.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {data.staff_activity.map((a, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="font-medium">{action(a.action)}</span>
                {a.target_label && <span className="text-muted">· {a.target_label}</span>}
                {a.actor_role && <Badge>{a.actor_role}</Badge>}
                <span className="ml-auto text-xs text-muted">
                  {a.actor_name ?? "—"} · {ago(a.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
