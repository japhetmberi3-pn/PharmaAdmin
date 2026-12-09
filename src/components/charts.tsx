"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/*
 * Graphiques à une seule série, dans la couleur de la marque : un axe, une couleur,
 * le titre de la carte nomme la mesure. Survol = info-bulle avec la valeur exacte.
 */

const BRAND = "#0f766e";
const GRID = "#e5e7eb";
const AXIS = { fontSize: 12, fill: "#6b7280" };

type Row = Record<string, string | number>;

function TooltipBox({ active, payload, label, format }: { active?: boolean; payload?: { value: number }[]; label?: string; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md">
      <p className="text-muted">{label}</p>
      <p className="mt-0.5 font-semibold text-ink tabular-nums">{format(payload[0].value)}</p>
    </div>
  );
}

const compactFmt = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const compact = { format: (v: number) => compactFmt.format(v).replace(/\u202f/g, "\u00a0") };

export function TrendArea({ data, x, y, format }: { data: Row[]; x: string; y: string; format: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`fill-${y}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.18} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => compact.format(v)} allowDecimals={false} />
        <Tooltip content={<TooltipBox format={format} />} cursor={{ stroke: "#5d6a66", strokeDasharray: "3 3" }} />
        <Area isAnimationActive={false} type="monotone" dataKey={y} stroke={BRAND} strokeWidth={2} fill={`url(#fill-${y})`} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, x, y, format, height = 220 }: { data: Row[]; x: string; y: string; format: (v: number) => string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={x} tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={(v) => compact.format(v)} />
        <Tooltip content={<TooltipBox format={format} />} cursor={{ fill: "rgba(11,61,54,0.06)" }} />
        <Bar isAnimationActive={false} dataKey={y} fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Répartition : barres horizontales étiquetées (plus lisibles qu'un camembert). */
export function Breakdown({ rows, format = (v) => v.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0") }: { rows: { label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">Aucune donnée.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label} : ${format(r.value)} (${total ? Math.round((r.value / total) * 100) : 0} %)`}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="text-muted tabular-nums">
              {format(r.value)} <span className="text-xs">· {total ? Math.round((r.value / total) * 100) : 0} %</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-chip">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
