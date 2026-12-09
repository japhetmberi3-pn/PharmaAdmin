"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { Alert, Card, Empty, Loading, PageHeader, Stat, Table, Toolbar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { num } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Report = { type: string; title: string; from: string; to: string; columns: string[]; rows: (string | number)[][]; summary: Record<string, string | number> };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const NO_PERIOD = ["pharmacies", "stock"];

/** Rapports : consultation à l'écran, export Excel (CSV) et PDF. */
export default function ReportsPage() {
  const types = useApi<{ types: Record<string, string> }>("/reports");
  const [type, setType] = useState("orders");
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(() => iso(new Date()));
  const { data, error, isPending, isFetching } = useApi<Report>(`/reports/${type}`, { from, to });
  const [busy, setBusy] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);

  const download = async (format: "csv" | "pdf") => {
    setBusy(format);
    setDlError(null);
    try {
      const res = await api.get(`/reports/${type}`, { params: { from, to, format }, responseType: "blob" });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-${type}-${from}-${to}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDlError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Rapports"
        subtitle="Choisissez un rapport et une période, puis exportez-le en Excel ou en PDF. Chaque export est enregistré dans le journal."
        actions={
          <>
            <button type="button" className="btn btn-secondary" disabled={!!busy || !data} onClick={() => download("csv")}>
              <FileSpreadsheet size={15} /> {busy === "csv" ? "Export…" : "Excel (CSV)"}
            </button>
            <button type="button" className="btn btn-primary" disabled={!!busy || !data} onClick={() => download("pdf")}>
              <FileDown size={15} /> {busy === "pdf" ? "Export…" : "PDF"}
            </button>
          </>
        }
      />
      <Toolbar>
        <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="Rapport">
          {Object.entries(types.data?.types ?? { orders: "Commandes et réservations" }).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {!NO_PERIOD.includes(type) ? (
          <>
            <input type="date" className="select" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Du" />
            <input type="date" className="select" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Au" />
          </>
        ) : (
          <span className="text-xs text-muted">État à la date d’aujourd’hui.</span>
        )}
      </Toolbar>
      {dlError && (
        <div className="mb-3">
          <Alert>{dlError}</Alert>
        </div>
      )}
      {isPending ? (
        <Loading />
      ) : error || !data ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {Object.entries(data.summary).map(([label, value]) => (
              <Stat key={label} label={label} value={typeof value === "number" ? num(value) : value} />
            ))}
          </div>
          <Card padded={false}>
            {data.rows.length === 0 ? (
              <Empty title="Aucune donnée sur cette période" />
            ) : (
              <Table busy={isFetching} head={data.columns}>
                {data.rows.slice(0, 500).map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j} className={`td ${typeof cell === "number" ? "tabular-nums" : ""}`}>
                        {typeof cell === "number" ? num(cell) : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </Table>
            )}
            {data.rows.length > 500 && <p className="border-t border-line px-4 py-2 text-xs text-muted">500 premières lignes affichées sur {num(data.rows.length)} : l’export contient tout.</p>}
          </Card>
        </>
      )}
    </>
  );
}
