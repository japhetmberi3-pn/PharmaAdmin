"use client";

import { useState } from "react";
import { Bars, Breakdown } from "@/components/charts";
import { Alert, Card, Empty, Loading, Stat, Table, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { duration } from "@/lib/crm";
import { num } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Stats = {
  stages: { stage: string; label: string; count: number }[];
  crm: { created: number; contacts: number; won: number; lost: number; success_rate: number | null; overdue: number };
  calls: { total: number; outbound: number; inbound: number; missed: number; answer_rate: number | null; avg_duration: number };
  per_day: { day: string; contacts: number }[];
  staff: { id: number; name: string; portfolio: number; contacts: number; won: number; lost: number; followups_done: number; overdue: number; calls: number; call_seconds: number }[];
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Résultats d'une période : les siens, ou ceux de toute l'équipe pour un superviseur. */
export function Performance() {
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 30 * 86_400_000)));
  const [to, setTo] = useState(() => iso(new Date()));
  const { data, error, isPending } = useApi<Stats>("/crm/stats", { from, to });

  return (
    <>
      <Toolbar>
        <input type="date" className="input w-auto" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="Du" />
        <span className="text-muted">→</span>
        <input type="date" className="input w-auto" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} aria-label="Au" />
      </Toolbar>
      {isPending ? (
        <Loading />
      ) : error || !data ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label="Nouveaux prospects" value={num(data.crm.created)} />
            <Stat label="Contacts" value={num(data.crm.contacts)} />
            <Stat label="Partenaires gagnés" value={num(data.crm.won)} hint={`${num(data.crm.lost)} abandon${data.crm.lost > 1 ? "s" : ""}`} />
            <Stat label="Taux de réussite" value={data.crm.success_rate === null ? "—" : `${data.crm.success_rate} %`} />
            <Stat label="Relances en retard" value={num(data.crm.overdue)} />
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
            <Card title="Contacts par jour">
              <Bars data={data.per_day} x="day" y="contacts" format={(v) => `${num(v)} contact${v > 1 ? "s" : ""}`} />
            </Card>
            <Card title="Portefeuille par étape">
              <Breakdown rows={data.stages.map((s) => ({ label: s.label, value: s.count }))} />
            </Card>
          </div>
          <Card title="Par commercial" padded={false}>
            {data.staff.length === 0 ? (
              <Empty title="Aucune activité" />
            ) : (
              <Table head={["Commercial", "Prospects en cours", "Contacts", "Relances faites", "En retard", "Gagnés", "Abandons", "Appels", "Temps d’appel"]}>
                {data.staff.map((s) => (
                  <tr key={s.id}>
                    <td className="td font-medium">{s.name}</td>
                    {[s.portfolio, s.contacts, s.followups_done].map((v, i) => (
                      <td key={i} className="td tabular-nums">
                        {num(v)}
                      </td>
                    ))}
                    <td className={`td tabular-nums ${s.overdue ? "font-medium text-red-700" : ""}`}>{num(s.overdue)}</td>
                    {[s.won, s.lost, s.calls].map((v, i) => (
                      <td key={i} className="td tabular-nums">
                        {num(v)}
                      </td>
                    ))}
                    <td className="td whitespace-nowrap tabular-nums">{duration(s.call_seconds)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Appels" value={num(data.calls.total)} hint={`${num(data.calls.outbound)} émis · ${num(data.calls.inbound)} reçus`} />
            <Stat label="Appels manqués" value={num(data.calls.missed)} />
            <Stat label="Taux de réponse" value={data.calls.answer_rate === null ? "—" : `${data.calls.answer_rate} %`} />
            <Stat label="Durée moyenne" value={duration(data.calls.avg_duration)} />
          </div>
        </div>
      )}
    </>
  );
}
