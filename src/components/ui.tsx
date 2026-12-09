"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2, Search, X } from "lucide-react";

export type Tone = "green" | "amber" | "red" | "blue" | "gray" | "lime";

const TONES: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  blue: "bg-sky-50 text-sky-800",
  gray: "bg-chip text-ink/70",
  lime: "bg-lime-soft text-brand",
};

const DOTS: Record<Tone, string> = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  blue: "bg-sky-500",
  gray: "bg-ink/30",
  lime: "bg-brand",
};

/** Badge de statut : toujours un libellé, la couleur n'est qu'un repère. */
export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`pill ${TONES[tone]}`}>
      <span className={`size-1.5 rounded-full ${DOTS[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

export function StatusBadge({ map, value }: { map: Record<string, [string, Tone]>; value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>;
  const [label, tone] = map[value] ?? [value, "gray" as Tone];
  return <Badge tone={tone}>{label}</Badge>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={`animate-spin text-muted ${className}`} size={20} aria-label="Chargement" />;
}

export function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="grid place-items-center gap-3 py-20 text-sm text-muted">
      <Spinner />
      {label}
    </div>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: ["border-red-200 bg-red-50 text-red-800", AlertTriangle],
    success: ["border-emerald-200 bg-emerald-50 text-emerald-800", CheckCircle2],
    info: ["border-sky-200 bg-sky-50 text-sky-900", Info],
  } as const;
  const [cls, Icon] = styles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-[13px] ${cls}`}>
      <Icon size={18} className="mt-px shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-1 px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        {subtitle && <div className="mt-1 max-w-3xl text-[13px] text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "", padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          {title && <h2 className="text-[13px] font-semibold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/** Champ de recherche : la valeur n'est transmise qu'après une courte pause de saisie. */
export function SearchInput({ value, onChange, placeholder = "Rechercher…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(t);
  }, [text, value, onChange]);

  return (
    <label className="relative block min-w-[220px] flex-1 sm:max-w-sm">
      <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input className="input pl-8" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

export function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-2">{children}</div>;
}

export function Pagination({ page, lastPage, total, from, to, onPage }: { page: number; lastPage: number; total: number; from: number | null; to: number | null; onPage: (p: number) => void }) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[12px] text-muted">
      <span>
        {from}–{to} sur {total.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0")}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" className="btn btn-ghost size-9 px-0" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Page précédente">
          <ChevronLeft size={18} />
        </button>
        <span className="px-2 text-ink">
          {page} / {lastPage}
        </span>
        <button type="button" className="btn btn-ghost size-9 px-0" disabled={page >= lastPage} onClick={() => onPage(page + 1)} aria-label="Page suivante">
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

/** Tableau : défilement horizontal sur petits écrans, en-têtes du style PharmaConnect. */
export function Table({ head, children, busy }: { head: ReactNode[]; children: ReactNode; busy?: boolean }) {
  return (
    <div className={`overflow-x-auto transition-opacity ${busy ? "opacity-60" : ""}`}>
      <table className="w-full border-separate border-spacing-0">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className="th">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:not(:last-child)>td]:border-b [&>tr>td]:border-line [&>tr:hover>td]:bg-chip/40">{children}</tbody>
      </table>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-lg bg-white shadow-xl`}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost size-9 px-0" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-red-700">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

/** Rangée « libellé : valeur » des fiches. */
export function Dl({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[160px_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="panel px-4 py-3">
      <p className="text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">{label}</p>
      <p className="mt-1.5 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: [T, ReactNode][] }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 border-b border-line" role="tablist">
      {tabs.map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={`tab ${value === v ? "tab-active" : ""}`} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Stock : rupture et stock faible (≤ 5, même seuil que le rapport de stock PharmaConnect) signalés en toutes lettres. */
export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <Badge tone="red">Rupture</Badge>;
  if (stock <= 5) return <Badge tone="amber">{stock} · faible</Badge>;
  return <span className="tabular-nums">{stock}</span>;
}
