"use client";

import { useState } from "react";
import { PhoneIncoming, PhoneOutgoing, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CallButton } from "@/components/calls/CallButton";
import { CallPanel, callTitle } from "@/components/calls/CallPanel";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { CALL_STATUS, duration, type CallRow } from "@/lib/crm";
import { ago, date, num } from "@/lib/format";
import { useAction, useApi, useFilters } from "@/lib/hooks";
import { useOpenFromQuery } from "@/lib/linkParam";
import type { Paginated } from "@/lib/types";

type Data = Paginated<CallRow> & { to_call_back: number; can_dial: boolean };
type Tab = "journal" | "back" | "config";

/** Téléphonie : journal des appels, appels à rappeler, configuration. */
export default function TelephonyPage() {
  const { can } = useAuth();
  const calls = can("calls.use");
  const [tab, setTab] = useState<Tab>(calls ? "journal" : "config");
  const [open, setOpen] = useState<number | null>(null);
  const count = useApi<Data>(calls ? "/calls" : null, { per_page: 5 }).data?.to_call_back ?? 0;
  useOpenFromQuery("appel", setOpen);

  return (
    <>
      <PageHeader title="Téléphonie" />
      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t);
          setOpen(null);
        }}
        tabs={[...(calls ? ([["journal", "Journal des appels"], ["back", `À rappeler${count ? ` (${num(count)})` : ""}`]] as [Tab, string][]) : []), ...(can("calls.configure") ? ([["config", "Configuration"]] as [Tab, string][]) : [])]}
      />
      {tab === "config" ? (
        <Configuration />
      ) : (
        <div className={`grid items-start gap-4 ${open ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]" : ""}`}>
          <Calls key={tab} back={tab === "back"} open={open} onOpen={setOpen} />
          {open && <CallPanel key={open} id={open} onClose={() => setOpen(null)} />}
        </div>
      )}
    </>
  );
}

function Calls({ back, open, onOpen }: { back: boolean; open: number | null; onOpen: (id: number) => void }) {
  const { filters, set, setPage } = useFilters({ q: "", direction: "", status: back ? "to_call_back" : "" });
  const { data, error, isPending, isFetching } = useApi<Data>("/calls", filters);
  return (
    <div className="min-w-0">
      <Toolbar>
        <SearchInput value={filters.q} onChange={(v) => set("q", v)} placeholder="Nom ou numéro…" />
        {!back && (
          <>
            <Select label="Sens" value={filters.direction} onChange={(v) => set("direction", v)} options={[["", "Reçus et émis"], ["inbound", "Reçus"], ["outbound", "Émis"]]} />
            <Select label="Résultat" value={filters.status} onChange={(v) => set("status", v)} options={[["", "Tous les résultats"], ...Object.entries(CALL_STATUS).map(([k, [l]]) => [k, l] as [string, string])]} />
          </>
        )}
      </Toolbar>
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.data.length === 0 ? (
          <Empty title={back ? "Personne à rappeler" : "Aucun appel"} />
        ) : (
          <>
            <Table busy={isFetching} head={["Contact", "Date", "Résultat", "Durée", "Collaborateur", ...(back ? [""] : [])]}>
              {data.data.map((c) => (
                <tr key={c.id} className={`cursor-pointer ${open === c.id ? "bg-brand-soft/60" : ""}`} onClick={() => onOpen(c.id)}>
                  <td className="td">
                    <span className="flex items-center gap-2.5">
                      {c.direction === "inbound" ? <PhoneIncoming size={15} className="shrink-0 text-muted" aria-label="Reçu" /> : <PhoneOutgoing size={15} className="shrink-0 text-muted" aria-label="Émis" />}
                      <span className="min-w-0">
                        <span className="block font-medium">{callTitle(c)}</span>
                        {c.contact_label && <span className="block text-xs text-muted">{c.contact_display}</span>}
                      </span>
                    </span>
                  </td>
                  <td className="td whitespace-nowrap text-muted">{date(c.started_at, true)}</td>
                  <td className="td">
                    <StatusBadge map={CALL_STATUS} value={c.status} />
                  </td>
                  <td className="td whitespace-nowrap tabular-nums">{duration(c.duration)}</td>
                  <td className="td text-muted">{c.staff ?? "—"}</td>
                  {back && (
                    <td className="td">
                      <CallButton compact number={c.contact_number} label="Rappeler" />
                    </td>
                  )}
                </tr>
              ))}
            </Table>
            <Pagination page={data.current_page} lastPage={data.last_page} total={data.total} from={data.from} to={data.to} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}

/* ---------- Configuration ---------- */

type Line = { id: number; name: string; email: string; ringover_user_id: number | null; ringover_number: string | null; phone_extension: string | null };
type Config = {
  pbx_token: boolean;
  pbx_dial: boolean;
  pbx_url: string;
  api_key: boolean;
  webhook_key: boolean;
  webhook_url: string | null;
  last_call_at: string | null;
  staff: Line[];
};

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <ul className="space-y-3 text-[13px]">
      {rows.map(([k, v]) => (
        <li key={k} className="flex items-center justify-between gap-4">
          <span>{k}</span>
          {v}
        </li>
      ))}
    </ul>
  );
}

function Configuration() {
  const { data, error, isPending } = useApi<Config>("/telephony");
  const sync = useAction<Record<string, never>>("post", "/telephony/sync-users");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Line | null>(null);
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const state = (ok: boolean, yes = "Configuré", no = "À configurer") => <Badge tone={ok ? "green" : "amber"}>{ok ? yes : no}</Badge>;
  const muted = (v: string) => <span className="text-right break-all text-muted">{v}</span>;
  const line = (s: Line) => (s.ringover_number ? `Ringover +${s.ringover_number}` : s.phone_extension ? `Poste ${s.phone_extension}` : null);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card title="Standard téléphonique">
          <Rows
            rows={[
              ["Jeton", state(data.pbx_token)],
              ["Appel en un clic", state(data.pbx_dial, "Activé", "Non")],
              ["Adresse des événements", muted(data.pbx_url)],
            ]}
          />
        </Card>
        <Card title="Ringover">
          <Rows
            rows={[
              ["Clé d’API", state(data.api_key)],
              ["Clé des webhooks", state(data.webhook_key)],
              ["Adresse des webhooks", data.webhook_url ? muted(data.webhook_url) : state(false)],
            ]}
          />
        </Card>
        <Card title="Journal">
          <Rows rows={[["Dernier appel", muted(data.last_call_at ? ago(data.last_call_at) : "Aucun")]]} />
        </Card>
      </div>
      <Card
        title="Lignes de l’équipe"
        padded={false}
        actions={
          data.api_key && (
            <button type="button" className="btn btn-secondary h-8 px-2.5 text-xs" disabled={sync.isPending} onClick={() => sync.mutateAsync({}).then(() => setSyncError(null), (e) => setSyncError(errorMessage(e)))}>
              <RefreshCw size={14} /> {sync.isPending ? "Synchronisation…" : "Synchroniser Ringover"}
            </button>
          )
        }
      >
        {syncError && (
          <div className="p-4">
            <Alert>{syncError}</Alert>
          </div>
        )}
        <Table head={["Collaborateur", "Ligne", ""]}>
          {data.staff.map((s) => (
            <tr key={s.id}>
              <td className="td">
                <span className="font-medium">{s.name}</span>
                <p className="text-xs text-muted">{s.email}</p>
              </td>
              <td className="td whitespace-nowrap">{line(s) ?? <Badge>Téléphone de l’appareil</Badge>}</td>
              <td className="td text-right">
                <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs" onClick={() => setEditing(s)}>
                  Modifier
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && <LineForm line={editing} ringover={data.api_key} onClose={() => setEditing(null)} />}
    </div>
  );
}

function LineForm({ line, ringover, onClose }: { line: Line; ringover: boolean; onClose: () => void }) {
  const [extension, setExtension] = useState(line.phone_extension ?? "");
  const [number, setNumber] = useState(line.ringover_number ? `+${line.ringover_number}` : "");
  const [userId, setUserId] = useState(line.ringover_user_id ? String(line.ringover_user_id) : "");
  const save = useAction<Record<string, unknown>>("patch", `/telephony/users/${line.id}`);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={line.name} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          save.mutateAsync({ phone_extension: extension.trim() || null, ringover_number: number.trim() || null, ringover_user_id: userId ? Number(userId) : null }).then(onClose, (err) => setError(errorMessage(err)));
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="Poste sur le standard">
          <input className="input" value={extension} onChange={(e) => setExtension(e.target.value)} placeholder="201" autoFocus />
        </Field>
        {(ringover || number || userId) && (
          <>
            <Field label="Numéro Ringover">
              <input className="input" inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="+242 06 123 45 67" />
            </Field>
            <Field label="Identifiant Ringover">
              <input className="input" inputMode="numeric" pattern="\d*" value={userId} onChange={(e) => setUserId(e.target.value)} />
            </Field>
          </>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" disabled={save.isPending}>
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  );
}
