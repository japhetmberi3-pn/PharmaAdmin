"use client";

import { action, date } from "@/lib/format";
import type { HistoryEntry } from "@/lib/types";
import { Badge, Empty } from "./ui";

function show(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Changements « avant → après » d'une entrée de journal. */
export function Changes({ old, next }: { old: Record<string, unknown> | null; next: Record<string, unknown> | null }) {
  const keys = Array.from(new Set([...Object.keys(old ?? {}), ...Object.keys(next ?? {})]));
  if (!keys.length) return null;
  return (
    <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
      {keys.map((k) => (
        <li key={k} className="break-words">
          <span className="font-medium text-ink/70">{k}</span> : {old && k in old ? <span className="line-through decoration-ink/30">{show(old[k])}</span> : null}
          {old && k in old && next && k in next ? " → " : null}
          {next && k in next ? <span className="text-ink">{show(next[k])}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export function History({ entries }: { entries: HistoryEntry[] }) {
  if (!entries.length) return <Empty title="Aucun historique" />;
  return (
    <ol className="relative space-y-5 border-l border-line pl-5">
      {entries.map((h, i) => (
        <li key={i} className="relative">
          <span className={`absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-white ${h.source === "back-office" ? "bg-brand" : "bg-ink/25"}`} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{action(h.action)}</span>
            <Badge tone={h.source === "back-office" ? "lime" : "gray"}>{h.source}</Badge>
          </div>
          <p className="text-xs text-muted">
            {h.actor ?? "Système"} · {date(h.at, true)}
          </p>
          {h.reason && <p className="mt-1 rounded-lg bg-chip px-3 py-2 text-sm">Motif : {h.reason}</p>}
          <Changes old={h.old} next={h.new} />
        </li>
      ))}
    </ol>
  );
}
