"use client";

/**
 * Écrans de comptabilité partagés : comptabilité d'une officine (/officine/{shop}/accounting)
 * et comptabilité propre de MUZAYA (/accounting/muzaya). Seule l'adresse de l'API change.
 */

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Ban, BookOpenCheck, FileDown, FileSpreadsheet, Lock, LockOpen, Plus } from "lucide-react";
import { Breakdown } from "@/components/charts";
import { ReasonDialog } from "@/components/ReasonDialog";
import { useToast } from "@/components/Toast";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, Pagination, Select, Stat, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { today } from "@/lib/cash";
import { date, fcfa, num } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import type { Paginated } from "@/lib/types";

/* ---------- Types de l'API de comptabilité ---------- */

type Treasury = {
  accounts: { id: number; name: string; type: string; active: boolean; opening_balance: number; in: number; out: number; balance: number }[];
  unassigned: number;
  total: number;
};
type Summary = {
  period: { from: string; to: string };
  revenue: number;
  expenses: number;
  result: number;
  margin: number | null;
  revenue_by_source: { key: string; label: string; total: number; count: number }[];
  expenses_by_category: { label: string; total: number; count: number }[];
  monthly: { month: string; label: string; revenue: number; expenses: number; result: number }[];
  treasury: Treasury;
  fiscal_year_start: string;
  locked_until: string | null;
};
type Entry = { date: string; type: "recette" | "depense"; source: string; piece: string; label: string; category: string | null; account: string | null; amount: number; balance: number };
type Expense = {
  id: number;
  date: string;
  label: string;
  amount: number;
  supplier: string | null;
  reference: string | null;
  note: string | null;
  recorded_by: string;
  status: "recorded" | "cancelled";
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  category: { id: number; name: string } | null;
  account: { id: number; name: string } | null;
  locked: boolean;
};
type Settings = {
  settings: { fiscal_year_start_month: number; locked_until: string | null; reference_required_above: number };
  categories: { id: number; name: string; code: string | null; active: boolean; used: number }[];
  accounts: { id: number; name: string; code: string | null; type: string; method_key: string | null; opening_balance: number; active: boolean }[];
  types: Record<string, string>;
};

const EXPENSE_STATUS: Record<string, [string, "green" | "red"]> = { recorded: ["Enregistrée", "green"], cancelled: ["Annulée", "red"] };
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export type Period = { from: string; to: string };
export type ExtraTab = { key: string; label: string; render: (period: Period) => ReactNode; noPeriod?: boolean };

/**
 * Comptabilité complète : vue d'ensemble, dépenses, journal (exports Excel, PDF, SYSCOHADA) et paramètres.
 * « platform » adapte les textes à MUZAYA (recettes = abonnements) ; « extraTabs » ajoute des onglets propres à la page.
 */
export function Ledger({ base, manage, settings, platform = false, readOnlyNote, extraTabs = [], first }: {
  base: string;
  manage: boolean;
  settings: boolean;
  platform?: boolean;
  readOnlyNote: string;
  extraTabs?: ExtraTab[];
  first?: string;
}) {
  const [tab, setTab] = useState<string>(first ?? "overview");
  const [period, setPeriod] = useState<Period>({ from: "", to: "" });
  const extra = extraTabs.find((t) => t.key === tab);
  const showPeriod = extra ? !extra.noPeriod : tab !== "settings";

  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["overview", platform ? "MUZAYA" : "Vue d’ensemble"],
          ...extraTabs.map((t): [string, ReactNode] => [t.key, t.label]),
          ["expenses", "Dépenses"],
          ["journal", "Journal et exports"],
          ["settings", "Paramètres"],
        ]}
      />
      {showPeriod && <PeriodBar period={period} onChange={setPeriod} />}
      {extra && extra.render(period)}
      {tab === "overview" && <Overview base={base} period={period} />}
      {tab === "expenses" && <Expenses base={base} period={period} manage={manage} />}
      {tab === "journal" && <Journal base={base} period={period} />}
      {tab === "settings" && <SettingsTab base={base} editable={settings} readOnlyNote={readOnlyNote} platform={platform} />}
    </>
  );
}

/** Période : exercice en cours par défaut, ou raccourcis et dates libres. */
export function PeriodBar({ period, onChange }: { period: { from: string; to: string }; onChange: (p: { from: string; to: string }) => void }) {
  const d = new Date();
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const presets: [string, { from: string; to: string }][] = [
    ["Exercice en cours", { from: "", to: "" }],
    ["Ce mois-ci", { from: iso(new Date(d.getFullYear(), d.getMonth(), 1)), to: today() }],
    ["Mois dernier", { from: iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), to: iso(new Date(d.getFullYear(), d.getMonth(), 0)) }],
    ["Aujourd’hui", { from: today(), to: today() }],
  ];
  return (
    <Toolbar>
      {presets.map(([label, p]) => (
        <button key={label} type="button" className={`btn h-8 px-3 text-xs ${period.from === p.from && period.to === p.to ? "btn-primary" : "btn-secondary"}`} onClick={() => onChange(p)}>
          {label}
        </button>
      ))}
      <span className="ml-2 text-xs text-muted">Du</span>
      <input type="date" className="input h-8 w-38" value={period.from} max={today()} onChange={(e) => onChange({ ...period, from: e.target.value })} aria-label="Du" />
      <span className="text-xs text-muted">au</span>
      <input type="date" className="input h-8 w-38" value={period.to} max={today()} onChange={(e) => onChange({ ...period, to: e.target.value })} aria-label="Au" />
    </Toolbar>
  );
}

export async function download(path: string, params: Record<string, string>, filename: string) {
  const res = await api.get(path, { params, responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Vue d'ensemble ---------- */

function Overview({ base, period }: { base: string; period: { from: string; to: string } }) {
  const { data, error, isPending } = useApi<Summary>(`${base}/summary`, period);
  const toast = useToast();
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const t = data.treasury;

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted">
        Du {date(data.period.from)} au {date(data.period.to)}
        {data.locked_until && <> · <Lock size={12} className="inline" /> comptes verrouillés jusqu’au {date(data.locked_until)}</>}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Recettes" value={fcfa(data.revenue)} hint={data.revenue_by_source.map((s) => `${s.label} : ${fcfa(s.total)}`).join(" · ")} />
        <Stat label="Dépenses" value={fcfa(data.expenses)} hint={`${num(data.expenses_by_category.reduce((s, c) => s + c.count, 0))} dépense(s)`} />
        <Stat label={data.result >= 0 ? "Résultat (bénéfice)" : "Résultat (perte)"} value={<span className={data.result < 0 ? "text-red-700" : ""}>{fcfa(data.result)}</span>} hint={data.margin === null ? undefined : `Marge : ${String(data.margin).replace(".", ",")} %`} />
        <Stat label="Trésorerie" value={fcfa(t.total)} hint={`Au ${date(data.period.to)}, tous comptes`} />
      </div>

      <Card
        title="Recettes et dépenses par mois"
        actions={
          <button type="button" className="btn btn-secondary h-8" onClick={() => download(`${base}/result.pdf`, period, `compte-de-resultat-${data.period.from}-${data.period.to}.pdf`).catch((e) => toast(errorMessage(e)))}>
            <FileDown size={15} /> Compte de résultat (PDF)
          </button>
        }
      >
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

      <div className="grid gap-4 2xl:grid-cols-2">
        <Card title="Dépenses par catégorie">
          <Breakdown rows={data.expenses_by_category.map((c) => ({ label: c.label, value: c.total }))} format={(v) => fcfa(v)} />
        </Card>
        <Card title="Trésorerie par compte" padded={false}>
          <Table head={["Compte", "Ouverture", "Entrées", "Sorties", "Solde"]}>
            {t.accounts.map((a) => (
              <tr key={a.id} className={a.active ? "" : "text-muted"}>
                <td className="td font-medium">{a.name}</td>
                <td className="td tabular-nums">{fcfa(a.opening_balance)}</td>
                <td className="td tabular-nums">{fcfa(a.in)}</td>
                <td className="td tabular-nums">{fcfa(a.out)}</td>
                <td className={`td font-semibold tabular-nums ${a.balance < 0 ? "text-red-700" : ""}`}>{fcfa(a.balance)}</td>
              </tr>
            ))}
            {t.unassigned !== 0 && (
              <tr>
                <td className="td" colSpan={4}>
                  Recettes à rapprocher <span className="text-xs text-muted">(commandes payées par Mobile Money, moyen « Autre »)</span>
                </td>
                <td className="td font-semibold tabular-nums">{fcfa(t.unassigned)}</td>
              </tr>
            )}
          </Table>
        </Card>
      </div>
    </div>
  );
}

/* ---------- Dépenses ---------- */

function Expenses({ base, period, manage }: { base: string; period: { from: string; to: string }; manage: boolean }) {
  const { filters, set, setPage } = useFilters({ category: "", status: "", q: "" });
  const { data, error, isPending, isFetching } = useApi<Paginated<Expense> & { sum: number }>(`${base}/expenses`, { ...filters, ...period });
  const settings = useApi<Settings>(`${base}/settings`);
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<Expense | null>(null);
  const cancel = useAction<{ reason: string }>("post", `${base}/expenses/${cancelling?.id}/cancel`);

  return (
    <>
      <Toolbar>
        <Select label="Catégorie" value={filters.category} onChange={(v) => set("category", v)} options={[["", "Toutes les catégories"], ...((settings.data?.categories ?? []).map((c) => [String(c.id), c.name]) as [string, string][])]} />
        <Select label="Statut" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Toutes"], ["recorded", "Enregistrées"], ["cancelled", "Annulées"]]} />
        <input className="input w-56" value={filters.q} onChange={(e) => set("q", e.target.value)} placeholder="Libellé, fournisseur, n° de facture" />
        {manage && (
          <button type="button" className="btn btn-primary ml-auto" onClick={() => setAdding(true)}>
            <Plus size={16} /> Nouvelle dépense
          </button>
        )}
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5"><Alert>{errorMessage(error)}</Alert></div>
        ) : data.data.length === 0 ? (
          <Empty title="Aucune dépense">{manage ? "Ajoutez vos dépenses (achats, loyer, salaires…) avec « Nouvelle dépense »." : "Aucune dépense sur cette période."}</Empty>
        ) : (
          <>
            <Table head={["Date", "Libellé", "Catégorie", "Compte", "Montant", "Saisie par", "Statut", ""]} busy={isFetching}>
              {data.data.map((e) => (
                <tr key={e.id} className={e.status === "cancelled" ? "text-muted" : ""}>
                  <td className="td whitespace-nowrap">{date(e.date)}</td>
                  <td className="td">
                    <span className="font-medium">{e.label}</span>
                    <div className="text-xs text-muted">{[e.supplier, e.reference && `Facture ${e.reference}`, e.note].filter(Boolean).join(" · ") || "—"}</div>
                    {e.status === "cancelled" && <div className="text-xs text-red-700">Annulée par {e.cancelled_by} : {e.cancel_reason}</div>}
                  </td>
                  <td className="td">{e.category?.name}</td>
                  <td className="td">{e.account?.name}</td>
                  <td className={`td font-medium tabular-nums whitespace-nowrap ${e.status === "cancelled" ? "line-through" : ""}`}>{fcfa(e.amount)}</td>
                  <td className="td">{e.recorded_by}</td>
                  <td className="td"><StatusBadge map={EXPENSE_STATUS} value={e.status} /></td>
                  <td className="td text-right">
                    {manage && e.status === "recorded" && (e.locked ? (
                      <span title="Période verrouillée"><Lock size={14} className="text-muted" /></span>
                    ) : (
                      <button type="button" className="btn btn-ghost h-8 px-2 text-red-700" onClick={() => setCancelling(e)} aria-label="Annuler la dépense"><Ban size={15} /></button>
                    ))}
                  </td>
                </tr>
              ))}
            </Table>
            <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[13px]">
              <span className="text-muted">Total des dépenses enregistrées (filtres appliqués)</span>
              <strong className="tabular-nums">{fcfa(data.sum)}</strong>
            </div>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
      {adding && settings.data && <ExpenseForm base={base} settings={settings.data} onClose={() => setAdding(false)} />}
      {cancelling && (
        <ReasonDialog
          title={`Annuler la dépense « ${cancelling.label} »`}
          description={<>{fcfa(cancelling.amount)} du {date(cancelling.date)}. La dépense reste visible, marquée annulée, avec votre motif.</>}
          confirmLabel="Annuler la dépense"
          danger
          onConfirm={(reason) => cancel.mutateAsync({ reason })}
          onClose={() => setCancelling(null)}
        />
      )}
    </>
  );
}

function ExpenseForm({ base, settings, onClose }: { base: string; settings: Settings; onClose: () => void }) {
  const categories = settings.categories.filter((c) => c.active);
  const accounts = settings.accounts.filter((a) => a.active);
  const [form, setForm] = useState({ date: today(), expense_category_id: String(categories[0]?.id ?? ""), accounting_account_id: String(accounts[0]?.id ?? ""), label: "", amount: "", supplier: "", reference: "", note: "" });
  const act = useAction<Record<string, unknown>>("post", `${base}/expenses`);
  const errors = fieldErrors(act.error);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: k === "amount" ? e.target.value.replace(/\D/g, "") : e.target.value }));
  const threshold = settings.settings.reference_required_above;

  return (
    <Modal title="Nouvelle dépense" onClose={onClose} wide>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate({ ...form, amount: Number(form.amount || 0), expense_category_id: Number(form.expense_category_id), accounting_account_id: Number(form.accounting_account_id) }, { onSuccess: onClose });
        }}
      >
        <div className="sm:col-span-2">
          <Field label="Libellé" error={errors.label}>
            <input className="input" autoFocus value={form.label} onChange={set("label")} maxLength={150} placeholder="Ex. : facture grossiste Laborex, loyer de décembre" />
          </Field>
        </div>
        <Field label="Montant (FCFA)" error={errors.amount}>
          <input className="input tabular-nums" inputMode="numeric" value={form.amount} onChange={set("amount")} />
        </Field>
        <Field label="Date" error={errors.date} hint={settings.settings.locked_until ? `Comptes verrouillés jusqu’au ${date(settings.settings.locked_until)}` : undefined}>
          <input type="date" className="input" value={form.date} max={today()} onChange={set("date")} />
        </Field>
        <Field label="Catégorie" error={errors.expense_category_id}>
          <select className="input" value={form.expense_category_id} onChange={set("expense_category_id")}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Payée depuis le compte" error={errors.accounting_account_id}>
          <select className="input" value={form.accounting_account_id} onChange={set("accounting_account_id")}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Field label="Fournisseur (facultatif)" error={errors.supplier}>
          <input className="input" value={form.supplier} onChange={set("supplier")} maxLength={120} />
        </Field>
        <Field label={`N° de facture${threshold > 0 ? ` (obligatoire au-delà de ${fcfa(threshold)})` : " (facultatif)"}`} error={errors.reference}>
          <input className="input" value={form.reference} onChange={set("reference")} maxLength={60} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Note (facultatif)" error={errors.note}>
            <input className="input" value={form.note} onChange={set("note")} maxLength={255} />
          </Field>
        </div>
        {act.error && !Object.keys(errors).length && <div className="sm:col-span-2"><Alert>{errorMessage(act.error)}</Alert></div>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={act.isPending}>Enregistrer la dépense</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Journal ---------- */

function Journal({ base, period }: { base: string; period: { from: string; to: string } }) {
  const [type, setType] = useState<"" | "recette" | "depense">("");
  const params = { ...period, type };
  const { data, error, isPending, isFetching } = useApi<{ entries: Entry[]; totals: { revenue: number; expenses: number; result: number }; period: { from: string; to: string } }>(`${base}/journal`, params);
  const [busy, setBusy] = useState<"" | "csv" | "pdf" | "syscohada">("");
  const toast = useToast();
  const exp = async (format: "csv" | "pdf" | "syscohada") => {
    setBusy(format);
    const name = format === "syscohada" ? `ecritures-syscohada-${data?.period.from}-${data?.period.to}.csv` : `journal-comptable-${data?.period.from}-${data?.period.to}.${format}`;
    await download(`${base}/journal`, { ...params, format }, name).catch((e) => toast(errorMessage(e)));
    setBusy("");
  };

  return (
    <>
      <Toolbar>
        <Select label="Écritures" value={type} onChange={setType} options={[["", "Recettes et dépenses"], ["recette", "Recettes"], ["depense", "Dépenses"]]} />
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn btn-secondary" disabled={!!busy || !data} onClick={() => exp("csv")}><FileSpreadsheet size={15} /> Excel (CSV)</button>
          <button type="button" className="btn btn-secondary" disabled={!!busy || !data} onClick={() => exp("pdf")}><FileDown size={15} /> PDF</button>
          <button type="button" className="btn btn-secondary" disabled={!!busy || !data} onClick={() => exp("syscohada")} title="Écritures en partie double (débit / crédit) avec les n° de comptes SYSCOHADA, pour le logiciel du comptable"><BookOpenCheck size={15} /> Écritures SYSCOHADA</button>
        </div>
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5"><Alert>{errorMessage(error)}</Alert></div>
        ) : data.entries.length === 0 ? (
          <Empty title="Aucune écriture">Aucune recette ni dépense sur cette période.</Empty>
        ) : (
          <>
            <Table head={["Date", "Pièce", "Libellé", "Catégorie", "Compte", "Recette", "Dépense", "Cumul"]} busy={isFetching}>
              {data.entries.map((e, i) => (
                <tr key={i}>
                  <td className="td whitespace-nowrap">{date(e.date)}</td>
                  <td className="td font-mono text-xs">{e.piece}</td>
                  <td className="td">{e.label}</td>
                  <td className="td">{e.category}</td>
                  <td className="td">{e.account ?? <Badge tone="amber">À rapprocher</Badge>}</td>
                  <td className="td tabular-nums whitespace-nowrap">{e.amount > 0 ? fcfa(e.amount) : ""}</td>
                  <td className="td text-red-700 tabular-nums whitespace-nowrap">{e.amount < 0 ? fcfa(-e.amount) : ""}</td>
                  <td className={`td tabular-nums whitespace-nowrap ${e.balance < 0 ? "text-red-700" : ""}`}>{fcfa(e.balance)}</td>
                </tr>
              ))}
            </Table>
            <div className="grid grid-cols-3 gap-4 border-t border-line px-4 py-3 text-[13px]">
              <span>Recettes : <strong className="tabular-nums">{fcfa(data.totals.revenue)}</strong></span>
              <span>Dépenses : <strong className="tabular-nums">{fcfa(data.totals.expenses)}</strong></span>
              <span>Résultat : <strong className={`tabular-nums ${data.totals.result < 0 ? "text-red-700" : ""}`}>{fcfa(data.totals.result)}</strong></span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

/* ---------- Paramètres ---------- */

function SettingsTab({ base, editable, readOnlyNote, platform }: { base: string; editable: boolean; readOnlyNote: string; platform: boolean }) {
  const { data, error, isPending } = useApi<Settings>(`${base}/settings`);
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  return (
    <div className="space-y-4">
      {!editable && <Alert tone="info">{readOnlyNote}</Alert>}
      <GeneralSettings base={base} data={data} editable={editable} />
      <div className="grid gap-4 2xl:grid-cols-2">
        <Categories base={base} data={data} editable={editable} />
        <Accounts base={base} data={data} editable={editable} platform={platform} />
      </div>
    </div>
  );
}

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function GeneralSettings({ base, data, editable }: { base: string; data: Settings; editable: boolean }) {
  const [form, setForm] = useState({
    fiscal_year_start_month: String(data.settings.fiscal_year_start_month),
    reference_required_above: String(data.settings.reference_required_above),
  });
  const act = useAction<Record<string, unknown>>("patch", `${base}/settings`);
  const errors = fieldErrors(act.error);

  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Card title="Exercice et règles de saisie">
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            act.mutate({ fiscal_year_start_month: Number(form.fiscal_year_start_month), reference_required_above: Number(form.reference_required_above || 0) });
          }}
        >
          <Field label="Début de l’exercice" error={errors.fiscal_year_start_month} hint="L’année comptable : période affichée par défaut.">
            <select className="input" disabled={!editable} value={form.fiscal_year_start_month} onChange={(e) => setForm((f) => ({ ...f, fiscal_year_start_month: e.target.value }))}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>1er {m}</option>)}
            </select>
          </Field>
          <Field label="N° de facture obligatoire au-delà de (FCFA)" error={errors.reference_required_above} hint="0 = jamais obligatoire.">
            <input className="input tabular-nums" inputMode="numeric" disabled={!editable} value={form.reference_required_above} onChange={(e) => setForm((f) => ({ ...f, reference_required_above: e.target.value.replace(/\D/g, "") }))} />
          </Field>
          {editable && (
            <div className="md:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={act.isPending}>Enregistrer</button>
            </div>
          )}
        </form>
      </Card>
      <LockCard base={base} lockedUntil={data.settings.locked_until} editable={editable} />
    </div>
  );
}

/**
 * Verrouillage des comptes : une fois un mois vérifié (par le comptable), on le verrouille pour que ses chiffres ne bougent plus.
 * Rouvrir une période verrouillée exige un motif, conservé dans le journal.
 */
function LockCard({ base, lockedUntil, editable }: { base: string; lockedUntil: string | null; editable: boolean }) {
  const now = new Date();
  const endLastMonth = isoDate(new Date(now.getFullYear(), now.getMonth(), 0));
  const yesterday = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const [until, setUntil] = useState(endLastMonth);
  const [reopening, setReopening] = useState(false);
  const act = useAction<{ locked_until: string | null; reason?: string }>("patch", `${base}/settings`);
  const toast = useToast();
  const lock = (d: string) => act.mutate({ locked_until: d }, { onError: (e) => toast(fieldErrors(e).locked_until ?? errorMessage(e)) });
  const monthName = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return (
    <Card title="Verrouillage des comptes">
      <div className={`mb-3 flex items-center gap-2 rounded-md px-3 py-2 text-[13px] ${lockedUntil ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-ink"}`}>
        {lockedUntil ? <Lock size={15} /> : <LockOpen size={15} />}
        {lockedUntil ? <span>Comptes verrouillés <strong>jusqu’au {date(lockedUntil)} inclus</strong>.</span> : <span>Aucune période n’est verrouillée.</span>}
      </div>
      <p className="mb-3 text-xs leading-relaxed text-muted">
        Quand un mois est terminé et vérifié (par exemple après le passage du comptable), verrouillez-le : plus personne ne peut ajouter, modifier ou annuler une dépense de
        cette période. Les chiffres déjà transmis ne bougent plus. Les ventes continuent normalement : seul le passé est figé.
      </p>
      {editable && (
        <div className="flex flex-wrap items-end gap-2">
          {lockedUntil !== endLastMonth && (
            <button type="button" className="btn btn-primary" disabled={act.isPending} onClick={() => lock(endLastMonth)}>
              <Lock size={15} /> Verrouiller jusqu’à fin {monthName}
            </button>
          )}
          <label className="flex items-center gap-2 text-xs text-muted">
            ou jusqu’au
            <input type="date" className="input h-9 w-40" max={yesterday} value={until} onChange={(e) => setUntil(e.target.value)} />
          </label>
          <button type="button" className="btn btn-secondary" disabled={act.isPending || !until} onClick={() => (lockedUntil && until < lockedUntil ? setReopening(true) : lock(until))}>
            Appliquer
          </button>
          {lockedUntil && (
            <button type="button" className="btn btn-ghost text-red-700" onClick={() => { setUntil(""); setReopening(true); }}>
              <LockOpen size={15} /> Déverrouiller
            </button>
          )}
        </div>
      )}
      {reopening && (
        <ReasonDialog
          title="Rouvrir une période verrouillée"
          description={<>Les dépenses de cette période pourront de nouveau être saisies ou annulées. Indiquez pourquoi : le motif est conservé dans le journal.</>}
          confirmLabel="Rouvrir"
          danger
          onConfirm={(reason) => act.mutateAsync({ locked_until: until || null, reason }).then(() => setUntil(endLastMonth))}
          onClose={() => setReopening(false)}
        />
      )}
    </Card>
  );
}

function Categories({ base, data, editable }: { base: string; data: Settings; editable: boolean }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; code: string } | null>(null);
  const add = useAction<{ name: string; code: string | null }>("post", `${base}/categories`);
  const update = useAction<{ id: number; name?: string; code?: string | null; active?: boolean }>("patch", (v) => `${base}/categories/${v.id}`);
  const toast = useToast();

  return (
    <Card title="Catégories de dépenses" padded={false}>
      {editable && (
        <form className="flex gap-2 border-b border-line p-3" onSubmit={(e) => { e.preventDefault(); add.mutate({ name, code: code || null }, { onSuccess: () => { setName(""); setCode(""); } }); }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle catégorie" maxLength={80} />
          <input className="input w-24 font-mono" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="N° cpte" maxLength={8} aria-label="N° de compte SYSCOHADA" />
          <button type="submit" className="btn btn-primary" disabled={add.isPending || name.trim().length < 2}><Plus size={15} /> Ajouter</button>
        </form>
      )}
      {add.error && <div className="px-3 pt-3"><Alert>{fieldErrors(add.error).name ?? fieldErrors(add.error).code ?? errorMessage(add.error)}</Alert></div>}
      <Table head={["Catégorie", "N° SYSCOHADA", "Dépenses", ""]}>
        {data.categories.map((c) => (
          <tr key={c.id} className={c.active ? "" : "text-muted"}>
            <td className="td">
              {editing?.id === c.id ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); update.mutate({ id: c.id, name: editing.name, code: editing.code || null }, { onSuccess: () => setEditing(null), onError: (er) => toast(fieldErrors(er).code ?? errorMessage(er)) }); }}>
                  <input className="input h-8" autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} />
                  <input className="input h-8 w-20 font-mono" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.replace(/\D/g, "") })} maxLength={8} aria-label="N° de compte SYSCOHADA" />
                  <button type="submit" className="btn btn-primary h-8">OK</button>
                </form>
              ) : (
                <>{c.name} {!c.active && <Badge tone="gray">Désactivée</Badge>}</>
              )}
            </td>
            <td className="td font-mono text-xs">{editing?.id === c.id ? "" : c.code ?? <span className="text-muted">—</span>}</td>
            <td className="td tabular-nums">{c.used}</td>
            <td className="td text-right whitespace-nowrap">
              {editable && editing?.id !== c.id && (
                <>
                  <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={() => setEditing({ id: c.id, name: c.name, code: c.code ?? "" })}>Modifier</button>
                  <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={() => update.mutate({ id: c.id, active: !c.active })}>{c.active ? "Désactiver" : "Réactiver"}</button>
                </>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </Card>
  );
}

function Accounts({ base, data, editable, platform }: { base: string; data: Settings; editable: boolean; platform: boolean }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<{ id: number; name: string; code: string; opening_balance: string } | null>(null);
  const update = useAction<{ id: number; name?: string; code?: string | null; opening_balance?: number; active?: boolean }>("patch", (v) => `${base}/accounts/${v.id}`);
  const toast = useToast();

  return (
    <Card title="Comptes de trésorerie" actions={editable && <button type="button" className="btn btn-secondary h-8" onClick={() => setAdding(true)}><Plus size={15} /> Compte</button>} padded={false}>
      <p className="border-b border-line px-4 py-2 text-xs text-muted">
        {platform
          ? "Les paiements d’abonnements vont automatiquement sur le compte de leur moyen de paiement (espèces → caisse, virement → banque, MTN, Airtel)."
          : "Les encaissements de la caisse vont automatiquement sur le compte du moyen de paiement (espèces → caisse, carte → banque, MTN, Airtel)."}{" "}
        Le solde d’ouverture est le montant présent au début de l’utilisation. Le n° SYSCOHADA sert à l’export des écritures (571 caisse, 521 banque, 552 Mobile Money).
      </p>
      <Table head={["Compte", "N° SYSCOHADA", "Type", "Solde d’ouverture", ""]}>
        {data.accounts.map((a) => (
          <tr key={a.id} className={a.active ? "" : "text-muted"}>
            <td className="td">
              {editing?.id === a.id ? (
                <input className="input h-8" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} />
              ) : (
                <>
                  {a.name} {a.method_key && <Badge tone="blue">{platform ? "Encaissements" : "Caisse"}</Badge>} {!a.active && <Badge tone="gray">Désactivé</Badge>}
                </>
              )}
            </td>
            <td className="td font-mono text-xs">
              {editing?.id === a.id ? (
                <input className="input h-8 w-20" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.replace(/\D/g, "") })} maxLength={8} aria-label="N° de compte SYSCOHADA" />
              ) : (
                a.code ?? <span className="text-muted">—</span>
              )}
            </td>
            <td className="td">{data.types[a.type] ?? a.type}</td>
            <td className="td tabular-nums">
              {editing?.id === a.id ? (
                <input className="input h-8 w-32" inputMode="numeric" value={editing.opening_balance} onChange={(e) => setEditing({ ...editing, opening_balance: e.target.value.replace(/[^\d-]/g, "") })} />
              ) : (
                fcfa(a.opening_balance)
              )}
            </td>
            <td className="td text-right whitespace-nowrap">
              {editable &&
                (editing?.id === a.id ? (
                  <button type="button" className="btn btn-primary h-8" onClick={() => update.mutate({ id: a.id, name: editing.name, code: editing.code || null, opening_balance: Number(editing.opening_balance || 0) }, { onSuccess: () => setEditing(null), onError: (e) => toast(errorMessage(e)) })}>Enregistrer</button>
                ) : (
                  <>
                    <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={() => setEditing({ id: a.id, name: a.name, code: a.code ?? "", opening_balance: String(a.opening_balance) })}>Modifier</button>
                    {!a.method_key && <button type="button" className="btn btn-ghost h-8 px-2 text-xs" onClick={() => update.mutate({ id: a.id, active: !a.active })}>{a.active ? "Désactiver" : "Réactiver"}</button>}
                  </>
                ))}
            </td>
          </tr>
        ))}
      </Table>
      {adding && <AccountForm base={base} types={data.types} onClose={() => setAdding(false)} />}
    </Card>
  );
}

function AccountForm({ base, types, onClose }: { base: string; types: Record<string, string>; onClose: () => void }) {
  const [form, setForm] = useState({ name: "", type: "bank", code: "", opening_balance: "" });
  const act = useAction<Record<string, unknown>>("post", `${base}/accounts`);
  const errors = fieldErrors(act.error);

  return (
    <Modal title="Nouveau compte de trésorerie" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ ...form, code: form.code || null, opening_balance: Number(form.opening_balance || 0) }, { onSuccess: onClose }); }}>
        <Field label="Nom du compte" error={errors.name}>
          <input className="input" autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={80} placeholder="Ex. : Banque BGFI, Caisse secondaire" />
        </Field>
        <Field label="Type" error={errors.type}>
          <select className="input" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
            {Object.entries(types).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="N° de compte SYSCOHADA" error={errors.code} hint="Ex. : 5211 pour une deuxième banque. Facultatif.">
          <input className="input font-mono" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.replace(/\D/g, "") }))} maxLength={8} />
        </Field>
        <Field label="Solde d’ouverture (FCFA)" error={errors.opening_balance}>
          <input className="input tabular-nums" inputMode="numeric" value={form.opening_balance} onChange={(e) => setForm((f) => ({ ...f, opening_balance: e.target.value.replace(/[^\d-]/g, "") }))} />
        </Field>
        {act.error && !Object.keys(errors).length && <Alert>{errorMessage(act.error)}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={act.isPending}>Ajouter</button>
        </div>
      </form>
    </Modal>
  );
}
