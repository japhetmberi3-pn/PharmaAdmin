"use client";

import { Check } from "lucide-react";
import { CertificationCard } from "@/components/Certification";
import { Alert, Card, Empty, Loading, PageHeader, StatusBadge, Table } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { date, fcfa, months, SUBSCRIPTION_STATUS } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { officineApi, useShopId } from "@/lib/officine";

type Overview = {
  certification: { certified_at: string | null; products_on_sale: number; threshold: number };
  subscription: null | {
    plan: { id: number; name: string; description: string | null; price: number; duration_months: number; features: string[] | null };
    status: string;
    suspension_reason: string | null;
    started_at: string;
    ends_at: string;
    days_left: number;
    payments: { amount: number; method: string; period_end: string; paid_at: string }[];
  };
};

/** Abonnement de l'officine (consultation) : attribué dès la certification, géré par MUZAYA. */
export default function OfficineSubscription() {
  const shopId = useShopId();
  const { data, error, isPending } = useApi<Overview>(officineApi(shopId, "/subscription"));
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const { certification: c, subscription: sub } = data;

  return (
    <>
      <PageHeader title="Abonnement" subtitle={`Activé automatiquement dès la certification (${c.threshold} produits en vente). Paiement et renouvellement : avec l’équipe MUZAYA.`} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,320px)_1fr]">
        <CertificationCard info={c} />
        <div className="min-w-0 space-y-4">
          {!sub ? (
            <Card>
              <Empty title={c.certified_at ? "Abonnement en préparation" : "Pas encore d’abonnement"}>
                {c.certified_at ? "L’officine est certifiée : MUZAYA activera son abonnement." : `Encore ${Math.max(0, c.threshold - c.products_on_sale)} produit(s) en vente avant la certification et l’abonnement.`}
              </Empty>
            </Card>
          ) : (
            <Card title="Abonnement en cours">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{sub.plan.name}</span>
                <StatusBadge map={SUBSCRIPTION_STATUS} value={sub.status} />
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {fcfa(sub.plan.price)} / {months(sub.plan.duration_months)} · depuis le {date(sub.started_at)} · échéance le {date(sub.ends_at)}
                {sub.status === "active" && ` (dans ${sub.days_left} j)`}
              </p>
              {sub.suspension_reason && <p className="mt-1 text-xs text-amber-800">{sub.suspension_reason}</p>}
              <ul className="mt-3 space-y-1 text-[13px]">
                {(sub.plan.features ?? []).map((f) => (
                  <li key={f} className="flex gap-1.5">
                    <Check size={14} className="mt-0.5 shrink-0 text-brand" /> {f}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {sub && sub.payments.length > 0 && (
            <Card title="Paiements enregistrés par MUZAYA" padded={false}>
              <Table head={["Date", "Montant", "Moyen", "Période jusqu’au"]}>
                {sub.payments.map((p, i) => (
                  <tr key={i}>
                    <td className="td whitespace-nowrap text-muted">{date(p.paid_at)}</td>
                    <td className="td tabular-nums">{fcfa(p.amount)}</td>
                    <td className="td">{p.method}</td>
                    <td className="td">{date(p.period_end)}</td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
