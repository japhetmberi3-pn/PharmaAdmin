"use client";

import { useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgeCheck, Calculator, FileSpreadsheet, Landmark } from "lucide-react";
import { useToast } from "@/components/Toast";
import { Alert, Badge, Card, Empty, Loading, PageHeader, Stat, StatusBadge, Table } from "@/components/ui";
import { Ledger, type Period } from "@/components/accounting/Ledger";
import { useAuth } from "@/components/AuthProvider";
import { api, errorMessage } from "@/lib/api";
import { date, fcfa } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Row = {
  id: number;
  name: string;
  account_status: string;
  certified: boolean;
  revenue: number;
  expenses: number;
  result: number;
  margin: number | null;
  counter: number;
  online: number;
  treasury: number;
  unassigned: number;
};
type Overview = {
  period: { from: string; to: string };
  totals: Omit<Row, "id" | "name" | "account_status" | "certified"> & { pharmacies: number; in_loss: number };
  monthly: { month: string; label: string; revenue: number; expenses: number; result: number }[];
  pharmacies: Row[];
};

const pct = (m: number | null) => (m === null ? "—" : `${String(m).replace(".", ",")} %`);

/** Comptabilité du back-office MUZAYA : comptabilité propre de la plateforme, officines consolidées, échéances à encaisser. */
export default function AccountingPage() {
  const { can } = useAuth();

  return (
    <>
      <PageHeader
        title="Comptabilité"
        subtitle="Comptabilité de MUZAYA (recettes des abonnements, dépenses de la plateforme), vue consolidée des officines et échéances à encaisser. Rien n’est supprimé : une erreur s’annule avec un motif ; un mois vérifié peut être verrouillé pour ne plus bouger."
      />
      <Ledger
        base="/accounting/muzaya"
        platform
        manage={can("accounting.manage")}
        settings={can("accounting.settings")}
        readOnlyNote="Seuls le super administrateur et le responsable financier peuvent modifier ces paramètres."
        extraTabs={[
          { key: "officines", label: "Officines", render: (period) => <Officines period={period} /> },
          { key: "receivables", label: "À encaisser", render: () => <Receivables />, noPeriod: true },
        ]}
      />
    </>
  );
}

type Receivable = { id: number; shop: { id: number; name: string } | null; plan: string | null; amount: number; ends_at: string; status: string; days: number };

/** Onglet « À encaisser » : abonnements arrivant à échéance ou échus sans renouvellement. */
function Receivables() {
  const { data, error, isPending } = useApi<{ data: Receivable[]; overdue: { count: number; amount: number }; upcoming: { count: number; amount: number } }>("/accounting/receivables");
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Échus non renouvelés (90 derniers jours)" value={<span className={data.overdue.amount ? "text-red-700" : ""}>{fcfa(data.overdue.amount)}</span>} hint={`${data.overdue.count} abonnement(s)`} />
        <Stat label="À échéance dans les 30 jours" value={fcfa(data.upcoming.amount)} hint={`${data.upcoming.count} abonnement(s)`} />
      </div>
      <Card title="Échéances" padded={false}>
        {data.data.length === 0 ? (
          <Empty title="Rien à encaisser">Aucun abonnement n’arrive à échéance dans les 30 jours.</Empty>
        ) : (
          <Table head={["Pharmacie", "Offre", "Échéance", "Montant", "État", ""]}>
            {data.data.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="td font-medium">{r.shop?.name ?? "—"}</td>
                <td className="td">{r.plan ?? "—"}</td>
                <td className="td whitespace-nowrap">
                  {date(r.ends_at)}{" "}
                  <span className={`text-xs ${r.days < 0 ? "text-red-700" : "text-muted"}`}>
                    {r.days < 0 ? `échu depuis ${-r.days} j` : r.days === 0 ? "aujourd’hui" : `dans ${r.days} j`}
                  </span>
                </td>
                <td className="td tabular-nums">{fcfa(r.amount)}</td>
                <td className="td"><StatusBadge map={{ active: ["Actif", "green"], expired: ["Expiré", "red"] }} value={r.status} /></td>
                <td className="td text-right"><Link href="/admin/subscriptions" className="btn btn-secondary h-7 px-2 text-xs">Enregistrer le paiement</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <p className="text-xs text-muted">Un paiement enregistré dans Abonnements (bouton « Renouveler ») apparaît aussitôt dans les recettes de MUZAYA, sur le compte de son moyen de paiement.</p>
    </div>
  );
}

/** Onglet « Officines » : comptabilité consolidée de toutes les pharmacies (consultation seule). */
function Officines({ period }: { period: Period }) {
  const { data, error, isPending, isFetching } = useApi<Overview>("/accounting", period);
  const [sort, setSort] = useState<"revenue" | "result" | "treasury" | "name">("revenue");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const exportCsv = async () => {
    setBusy(true);
    try {
      const res = await api.get("/accounting", { params: { ...period, format: "csv" }, responseType: "blob" });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `comptabilite-officines-${data?.period.from ?? ""}-${data?.period.to ?? ""}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const rows = [...(data?.pharmacies ?? [])].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "fr") : b[sort] - a[sort]));
  const t = data?.totals;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted">Recettes (caisse et commandes en ligne), dépenses, résultat et trésorerie de chaque pharmacie. Les saisies se font dans la comptabilité de chaque officine.</p>
        <button type="button" className="btn btn-secondary h-8" onClick={exportCsv} disabled={busy || !data}>
          <FileSpreadsheet size={15} /> Exporter (Excel)
        </button>
      </div>
      {isPending ? (
        <Loading />
      ) : error || !data || !t ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-4">
          <p className="text-[13px] text-muted">
            Du {date(data.period.from)} au {date(data.period.to)} · {t.pharmacies} pharmacie(s)
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Recettes" value={fcfa(t.revenue)} hint={`Comptoir : ${fcfa(t.counter)} · En ligne : ${fcfa(t.online)}`} />
            <Stat label="Dépenses" value={fcfa(t.expenses)} />
            <Stat
              label={t.result >= 0 ? "Résultat cumulé" : "Résultat cumulé (perte)"}
              value={<span className={t.result < 0 ? "text-red-700" : ""}>{fcfa(t.result)}</span>}
              hint={`Marge : ${pct(t.margin)}${t.in_loss ? ` · ${t.in_loss} officine(s) en perte` : ""}`}
            />
            <Stat label="Trésorerie des officines" value={fcfa(t.treasury)} hint={t.unassigned ? `dont ${fcfa(t.unassigned)} à rapprocher` : `Au ${date(data.period.to)}`} />
          </div>

          <Card title="Recettes et dépenses par mois, toutes officines">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="24%">
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => new Intl.NumberFormat("fr-FR", { notation: "compact" }).format(v)} />
                <Tooltip formatter={(v) => fcfa(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="revenue" name="Recettes" fill="#0f766e" radius={[3, 3, 0, 0]} maxBarSize={26} />
                <Bar isAnimationActive={false} dataKey="expenses" name="Dépenses" fill="#d97706" radius={[3, 3, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            title="Par pharmacie"
            padded={false}
            actions={
              <select className="input h-8 w-auto text-xs" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Trier">
                <option value="revenue">Trier par recettes</option>
                <option value="result">Trier par résultat</option>
                <option value="treasury">Trier par trésorerie</option>
                <option value="name">Trier par nom</option>
              </select>
            }
          >
            {rows.length === 0 ? (
              <Empty title="Aucune pharmacie">Les pharmacies apparaîtront ici dès leur inscription.</Empty>
            ) : (
              <Table busy={isFetching} head={["Pharmacie", "Comptoir", "En ligne", "Recettes", "Dépenses", "Résultat", "Marge", "Trésorerie", ""]}>
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="td">
                      <div className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                        {r.name}
                        {r.certified && <BadgeCheck size={14} className="text-brand" aria-label="Certifiée" />}
                      </div>
                      {r.account_status === "suspended" && <Badge tone="red">Suspendue</Badge>}
                    </td>
                    <td className="td tabular-nums">{fcfa(r.counter)}</td>
                    <td className="td tabular-nums">{fcfa(r.online)}</td>
                    <td className="td font-medium tabular-nums">{fcfa(r.revenue)}</td>
                    <td className="td tabular-nums">{fcfa(r.expenses)}</td>
                    <td className={`td font-semibold tabular-nums ${r.result < 0 ? "text-red-700" : ""}`}>{fcfa(r.result)}</td>
                    <td className="td tabular-nums">{pct(r.margin)}</td>
                    <td className={`td tabular-nums ${r.treasury < 0 ? "text-red-700" : ""}`}>
                      {fcfa(r.treasury)}
                      {r.unassigned !== 0 && <div className="text-[11px] whitespace-nowrap text-muted">dont {fcfa(r.unassigned)} à rapprocher</div>}
                    </td>
                    <td className="td whitespace-nowrap text-right">
                      <Link href={`/admin/officine/${r.id}/accounting`} className="btn btn-secondary h-7 px-2 text-xs" title="Comptabilité de l’officine">
                        <Landmark size={13} /> Comptes
                      </Link>{" "}
                      <Link href={`/admin/officine/${r.id}/cash`} className="btn btn-secondary h-7 px-2 text-xs" title="Caisse de l’officine">
                        <Calculator size={13} /> Caisse
                      </Link>
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td className="td">Total</td>
                  <td className="td tabular-nums">{fcfa(t.counter)}</td>
                  <td className="td tabular-nums">{fcfa(t.online)}</td>
                  <td className="td tabular-nums">{fcfa(t.revenue)}</td>
                  <td className="td tabular-nums">{fcfa(t.expenses)}</td>
                  <td className={`td tabular-nums ${t.result < 0 ? "text-red-700" : ""}`}>{fcfa(t.result)}</td>
                  <td className="td tabular-nums">{pct(t.margin)}</td>
                  <td className="td tabular-nums">{fcfa(t.treasury)}</td>
                  <td className="td" />
                </tr>
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
