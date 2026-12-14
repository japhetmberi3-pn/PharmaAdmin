"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Moon, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Stat } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";
import type { DutyShiftRow, Paginated, Pharmacy } from "@/lib/types";

type Data = { from: string; to: string; shifts: DutyShiftRow[]; on_duty_now: number };

const WEEKS = 2;

function monday(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Valeur d'un champ datetime-local (heure locale). */
const local = (d: Date) => `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const hm = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (d: Date) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());

/** Pharmacies de garde (§14) : calendrier sur deux semaines, saisie, publication sur le site. */
export default function DutyPage() {
  const [start, setStart] = useState(() => monday(new Date()));
  const end = useMemo(() => {
    const e = new Date(start);
    e.setDate(e.getDate() + WEEKS * 7 - 1);
    return e;
  }, [start]);
  const { data, error, isPending } = useApi<Data>("/duty", { from: ymd(start), to: ymd(end) });
  const [editing, setEditing] = useState<DutyShiftRow | "new" | null>(null);
  const [newDay, setNewDay] = useState<Date | null>(null);
  const save = useAction<Record<string, unknown>>("patch", (v) => `/duty/${v.id}`);
  const remove = useAction<{ id: number }>("delete", (v) => `/duty/${v.id}`);

  const days = useMemo(() => {
    const out: Date[] = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      out.push(d);
    }
    return out;
  }, [start]);

  const move = (weeks: number) => {
    const d = new Date(start);
    d.setDate(d.getDate() + weeks * 7);
    setStart(d);
  };

  const byDay = (d: Date) =>
    (data?.shifts ?? []).filter((s) => {
      const a = new Date(s.starts_at);
      const b = new Date(s.ends_at);
      const dayStart = new Date(d);
      const dayEnd = new Date(d);
      dayEnd.setDate(dayEnd.getDate() + 1);
      return a < dayEnd && b > dayStart && (a >= dayStart || ymd(d) === ymd(start));
    });

  const togglePublish = (s: DutyShiftRow) =>
    save.mutate({ id: s.id, shop_id: s.shop?.id, starts_at: s.starts_at, ends_at: s.ends_at, note: s.note, published: !s.published });

  const today = ymd(new Date());

  return (
    <>
      <PageHeader
        title="Pharmacies de garde"
        subtitle="Les gardes publiées apparaissent sur le site (page « Pharmacies de garde », fiches et liste des pharmacies)."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => { setNewDay(null); setEditing("new"); }}>
            <Plus size={16} /> Programmer une garde
          </button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="De garde maintenant" value={data?.on_duty_now ?? "—"} />
        <Stat label={`Gardes sur ${WEEKS} semaines`} value={data?.shifts.length ?? "—"} />
        <Stat label="Non publiées" value={data ? data.shifts.filter((s) => !s.published).length : "—"} hint="Visibles seulement ici" />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => move(-1)} aria-label="Semaine précédente"><ChevronLeft size={16} /></button>
        <button type="button" className="btn btn-secondary" onClick={() => setStart(monday(new Date()))}>Cette semaine</button>
        <button type="button" className="btn btn-secondary" onClick={() => move(1)} aria-label="Semaine suivante"><ChevronRight size={16} /></button>
        <span className="ml-2 text-sm text-muted">
          Du {start.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au {end.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
        </span>
      </div>

      {error && <Alert>{errorMessage(error)}</Alert>}
      {isPending ? (
        <Loading />
      ) : (
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {days.map((d) => {
              const items = byDay(d);
              const isToday = ymd(d) === today;
              return (
                <li key={ymd(d)} className={`grid gap-2 px-4 py-3 sm:grid-cols-[200px_1fr_auto] sm:items-start ${isToday ? "bg-emerald-50/50" : ""}`}>
                  <div className="text-sm font-medium">
                    {dayLabel(d)} {isToday && <Badge tone="green">Aujourd’hui</Badge>}
                  </div>
                  <div className="space-y-2">
                    {items.length === 0 && <p className="text-sm text-muted">Aucune garde</p>}
                    {items.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm">
                        <Moon size={14} className="text-muted" />
                        <span className="font-medium">{s.shop?.name ?? "Pharmacie supprimée"}</span>
                        <span className="text-muted">
                          {hm(s.starts_at)} → {new Date(s.ends_at).toDateString() !== new Date(s.starts_at).toDateString() ? `${new Date(s.ends_at).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })} ` : ""}
                          {hm(s.ends_at)}
                        </span>
                        {s.current && <Badge tone="green">En cours</Badge>}
                        {!s.published && <Badge tone="amber">Non publiée</Badge>}
                        {!s.shop_active && <Badge tone="red">Pharmacie suspendue</Badge>}
                        {s.note && <span className="text-muted">· {s.note}</span>}
                        <span className="ml-auto flex gap-1">
                          <button type="button" className="btn btn-ghost h-7 px-2" title={s.published ? "Retirer du site" : "Publier sur le site"} onClick={() => togglePublish(s)}>
                            {s.published ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <button type="button" className="btn btn-ghost h-7 px-2" title="Modifier" onClick={() => setEditing(s)}><Pencil size={14} /></button>
                          <button
                            type="button"
                            className="btn btn-ghost h-7 px-2 text-red-700"
                            title="Supprimer"
                            onClick={() => window.confirm(`Supprimer la garde de ${s.shop?.name ?? "cette pharmacie"} ?`) && remove.mutate({ id: s.id })}
                          >
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn btn-ghost h-8 justify-self-start text-sm sm:justify-self-end" onClick={() => { setNewDay(d); setEditing("new"); }}>
                    <Plus size={14} /> Ajouter
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {data && data.shifts.length === 0 && !isPending && (
        <div className="mt-4">
          <Empty title="Aucune garde sur ces deux semaines">Utilisez « Programmer une garde » ou « Ajouter » sur un jour.</Empty>
        </div>
      )}

      {editing && <DutyForm shift={editing === "new" ? null : editing} day={newDay} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Raccourcis de période à partir d'un jour donné. */
function preset(kind: "night" | "day" | "full" | "weekend", day: Date): [Date, Date] {
  const at = (d: Date, plus: number, h: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + plus);
    x.setHours(h, 0, 0, 0);
    return x;
  };
  if (kind === "night") return [at(day, 0, 20), at(day, 1, 8)];
  if (kind === "day") return [at(day, 0, 8), at(day, 0, 20)];
  if (kind === "full") return [at(day, 0, 8), at(day, 1, 8)];
  const sat = new Date(day);
  sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7));
  return [at(sat, 0, 8), at(sat, 2, 8)];
}

function DutyForm({ shift, day, onClose }: { shift: DutyShiftRow | null; day: Date | null; onClose: () => void }) {
  const base = day ?? new Date();
  const [initStart, initEnd] = preset("night", base);
  const [shopId, setShopId] = useState(String(shift?.shop?.id ?? ""));
  const [startsAt, setStartsAt] = useState(local(shift ? new Date(shift.starts_at) : initStart));
  const [endsAt, setEndsAt] = useState(local(shift ? new Date(shift.ends_at) : initEnd));
  const [note, setNote] = useState(shift?.note ?? "");
  const [published, setPublished] = useState(shift?.published ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const shops = useApi<Paginated<Pharmacy>>("/pharmacies", { per_page: 100, account: "active" });
  const create = useAction<Record<string, unknown>>("post", "/duty");
  const update = useAction<Record<string, unknown>>("patch", (v) => `/duty/${v.id}`);
  const busy = create.isPending || update.isPending;

  const apply = (kind: "night" | "day" | "full" | "weekend") => {
    const [a, b] = preset(kind, new Date(startsAt.slice(0, 10) + "T12:00"));
    setStartsAt(local(a));
    setEndsAt(local(b));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const body = {
      id: shift?.id,
      shop_id: Number(shopId),
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      note: note.trim() || null,
      published,
    };
    try {
      await (shift ? update : create).mutateAsync(body);
      onClose();
    } catch (err) {
      const f = fieldErrors(err);
      setErrors(Object.keys(f).length ? f : { form: errorMessage(err) });
    }
  }

  return (
    <Modal title={shift ? "Modifier la garde" : "Programmer une garde"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {errors.form && <Alert>{errors.form}</Alert>}
        <Field label="Pharmacie" error={errors.shop_id}>
          <select className="input" required value={shopId} onChange={(e) => setShopId(e.target.value)}>
            <option value="">{shops.isPending ? "Chargement…" : "Choisir une pharmacie"}</option>
            {(shops.data?.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.neighborhood ? ` · ${p.neighborhood}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Raccourcis</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary h-8" onClick={() => apply("night")}>Nuit · 20 h → 8 h</button>
            <button type="button" className="btn btn-secondary h-8" onClick={() => apply("day")}>Journée · 8 h → 20 h</button>
            <button type="button" className="btn btn-secondary h-8" onClick={() => apply("full")}>24 h · 8 h → 8 h</button>
            <button type="button" className="btn btn-secondary h-8" onClick={() => apply("weekend")}>Week-end · sam. 8 h → lun. 8 h</button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Début" error={errors.starts_at}>
            <input type="datetime-local" className="input" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </Field>
          <Field label="Fin" error={errors.ends_at}>
            <input type="datetime-local" className="input" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Note (facultatif)" hint="Visible sur le site, ex. « Sonnez à la grille »." error={errors.note}>
          <input className="input" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Publier sur le site
        </label>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={busy || !shopId}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
      </form>
    </Modal>
  );
}
