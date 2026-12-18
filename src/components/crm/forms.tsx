"use client";

import { useState, type ReactNode } from "react";
import { Alert, Field, Modal } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { inDays, localInput, type CrmAccount, type CrmOptions } from "@/lib/crm";
import { useAction, useApi } from "@/lib/hooks";

export const useCrmOptions = () => useApi<CrmOptions>("/crm/options").data;

const entries = (o: Record<string, string> | undefined) =>
  Object.entries(o ?? {}).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ));

/** Fenêtre avec formulaire : erreurs du serveur, bouton occupé, fermeture après succès. */
function FormModal({ title, submitLabel, onSubmit, onClose, wide, children }: { title: string; submitLabel: string; onSubmit: () => Promise<unknown>; onClose: () => void; wide?: boolean; children: (errors: Record<string, string>) => ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose} wide={wide}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          setErrors({});
          try {
            await onSubmit();
            onClose();
          } catch (err) {
            setErrors(fieldErrors(err));
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
      >
        {error && <Alert>{error}</Alert>}
        {children(errors)}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Enregistrement…" : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Fiche ---------- */

const FIELDS = ["name", "contact_name", "contact_role", "phone", "phone2", "email", "address", "neighborhood", "city", "source", "observations"] as const;
type FormState = Record<(typeof FIELDS)[number] | "owner_id", string>;

export function AccountForm({ account, phone = "", onClose, onCreated }: { account?: CrmAccount; phone?: string; onClose: () => void; onCreated?: (id: number) => void }) {
  const options = useCrmOptions();
  const [form, setForm] = useState<FormState>(() => ({
    ...(Object.fromEntries(FIELDS.map((k) => [k, account?.[k] ?? ""])) as Omit<FormState, "owner_id">),
    owner_id: "",
    ...(account ? {} : { phone, city: "Brazzaville" }),
  }));
  const save = useAction<Record<string, unknown>>(account ? "patch" : "post", account ? `/crm/accounts/${account.id}` : "/crm/accounts");
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const input = (k: keyof FormState, label: string, errors: Record<string, string>, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} error={errors[k]}>
      <input className="input" value={form[k]} onChange={set(k)} {...props} />
    </Field>
  );

  return (
    <FormModal
      wide
      title={account ? "Modifier la fiche" : "Nouveau prospect"}
      submitLabel={account ? "Enregistrer" : "Ajouter"}
      onClose={onClose}
      onSubmit={async () => {
        const { owner_id, ...rest } = form;
        const payload: Record<string, unknown> = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim() || null]));
        if (!account && owner_id) payload.owner_id = Number(owner_id);
        const res = await save.mutateAsync(payload);
        const created = (res.account as { id: number } | undefined)?.id;
        if (created) onCreated?.(created);
      }}
    >
      {(errors) => (
        <>
          {input("name", "Nom de la pharmacie", errors, { required: true, autoFocus: true })}
          <div className="grid gap-3 sm:grid-cols-2">
            {input("contact_name", "Responsable", errors)}
            {input("contact_role", "Fonction", errors, { placeholder: "Titulaire" })}
            {input("phone", "Téléphone", errors, { inputMode: "tel", placeholder: "06 123 45 67" })}
            {input("phone2", "Autre téléphone", errors, { inputMode: "tel" })}
            {input("email", "E-mail", errors, { type: "email" })}
            <Field label="Origine" error={errors.source}>
              <select className="select w-full" value={form.source} onChange={set("source")}>
                <option value="">—</option>
                {entries(options?.sources)}
              </select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {input("address", "Adresse", errors)}
            {input("neighborhood", "Quartier", errors)}
            {input("city", "Ville", errors)}
          </div>
          {!account && !!options?.staff.length && (
            <Field label="Commercial" error={errors.owner_id}>
              <select className="select w-full" value={form.owner_id} onChange={set("owner_id")}>
                <option value="">Moi</option>
                {options.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Observations" error={errors.observations} hint="Aucune information médicale sur un patient.">
            <textarea className="input" rows={3} value={form.observations} onChange={set("observations")} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

/* ---------- Échanges et relances ---------- */

type Next = { on: boolean; type: string; due: string; note: string };
const emptyNext = (): Next => ({ on: false, type: "appel", due: localInput(inDays(3)), note: "" });
const nextPayload = (n: Next) => (n.on ? { next: { type: n.type, due_at: new Date(n.due).toISOString(), note: n.note.trim() || null } } : {});

function DueField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Field label="Date et heure" error={error}>
      <input type="datetime-local" className="input" required value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="mt-1.5 flex flex-wrap gap-1">
        {([["Demain", 1], ["3 jours", 3], ["1 semaine", 7], ["1 mois", 30]] as const).map(([l, d]) => (
          <button key={l} type="button" className="rounded border border-line bg-white px-2 py-0.5 text-[11px] text-muted hover:bg-chip" onClick={() => onChange(localInput(inDays(d)))}>
            {l}
          </button>
        ))}
      </span>
    </Field>
  );
}

function NextFields({ next, setNext, options, errors }: { next: Next; setNext: (n: Next) => void; options?: CrmOptions; errors: Record<string, string> }) {
  return (
    <div className="rounded-md border border-line p-3">
      <label className="flex items-center gap-2 text-[13px] font-medium">
        <input type="checkbox" className="size-4 accent-brand" checked={next.on} onChange={(e) => setNext({ ...next, on: e.target.checked })} /> Programmer la prochaine relance
      </label>
      {next.on && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Action">
            <select className="select w-full" value={next.type} onChange={(e) => setNext({ ...next, type: e.target.value })}>
              {entries(options?.followup_types)}
            </select>
          </Field>
          <DueField value={next.due} onChange={(due) => setNext({ ...next, due })} error={errors["next.due_at"]} />
          <div className="sm:col-span-2">
            <Field label="À faire" error={errors["next.note"]}>
              <input className="input" value={next.note} maxLength={1000} onChange={(e) => setNext({ ...next, note: e.target.value })} />
            </Field>
          </div>
        </div>
      )}
    </div>
  );
}

export function Outcomes({ value, onChange, options, error }: { value: string; onChange: (v: string) => void; options?: CrmOptions; error?: string }) {
  return (
    <fieldset>
      <legend className="label">Résultat</legend>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(options?.outcomes ?? {}).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(value === k ? "" : k)} className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${value === k ? "border-brand bg-brand-soft text-brand" : "border-line bg-white text-muted hover:bg-chip"}`}>
            {l}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </fieldset>
  );
}

export function ActivityForm({ accountId, onClose }: { accountId: number; onClose: () => void }) {
  const options = useCrmOptions();
  const [type, setType] = useState("appel");
  const [outcome, setOutcome] = useState("");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState(() => localInput(new Date()));
  const [next, setNext] = useState(emptyNext);
  const save = useAction("post", `/crm/accounts/${accountId}/activities`);
  return (
    <FormModal
      title="Nouvel échange"
      submitLabel="Enregistrer"
      onClose={onClose}
      onSubmit={() => save.mutateAsync({ type, outcome: type === "note" ? null : outcome || null, body: body.trim() || null, occurred_at: new Date(when).toISOString(), ...nextPayload(next) })}
    >
      {(errors) => (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type">
              <select className="select w-full" value={type} onChange={(e) => setType(e.target.value)}>
                {entries(options?.activity_types)}
              </select>
            </Field>
            <Field label="Date" error={errors.occurred_at}>
              <input type="datetime-local" className="input" required value={when} max={localInput(new Date())} onChange={(e) => setWhen(e.target.value)} />
            </Field>
          </div>
          {type !== "note" && <Outcomes value={outcome} onChange={setOutcome} options={options} />}
          <Field label="Compte rendu" error={errors.body}>
            <textarea className="input" rows={4} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <NextFields next={next} setNext={setNext} options={options} errors={errors} />
        </>
      )}
    </FormModal>
  );
}

export function FollowupForm({ accountId, onClose }: { accountId: number; onClose: () => void }) {
  const options = useCrmOptions();
  const [type, setType] = useState("appel");
  const [due, setDue] = useState(() => localInput(inDays(1)));
  const [note, setNote] = useState("");
  const save = useAction("post", `/crm/accounts/${accountId}/followups`);
  return (
    <FormModal title="Programmer une relance" submitLabel="Programmer" onClose={onClose} onSubmit={() => save.mutateAsync({ type, due_at: new Date(due).toISOString(), note: note.trim() || null })}>
      {(errors) => (
        <>
          <Field label="Action">
            <select className="select w-full" value={type} onChange={(e) => setType(e.target.value)}>
              {entries(options?.followup_types)}
            </select>
          </Field>
          <DueField value={due} onChange={setDue} error={errors.due_at} />
          <Field label="À faire" error={errors.note}>
            <input className="input" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export function CompleteForm({ followupId, title, onClose }: { followupId: number; title: string; onClose: () => void }) {
  const options = useCrmOptions();
  const [outcome, setOutcome] = useState("");
  const [result, setResult] = useState("");
  const [next, setNext] = useState(emptyNext);
  const save = useAction("post", `/crm/followups/${followupId}/complete`);
  return (
    <FormModal title={title} submitLabel="Terminer la relance" onClose={onClose} onSubmit={() => save.mutateAsync({ outcome: outcome || null, result: result.trim() || null, ...nextPayload(next) })}>
      {(errors) => (
        <>
          <Outcomes value={outcome} onChange={setOutcome} options={options} error={errors.outcome} />
          <Field label="Compte rendu" error={errors.result}>
            <textarea className="input" rows={3} value={result} maxLength={1000} onChange={(e) => setResult(e.target.value)} />
          </Field>
          <NextFields next={next} setNext={setNext} options={options} errors={errors} />
        </>
      )}
    </FormModal>
  );
}

export function RescheduleForm({ followupId, onClose }: { followupId: number; onClose: () => void }) {
  const [due, setDue] = useState(() => localInput(inDays(1)));
  const save = useAction("patch", `/crm/followups/${followupId}`);
  return (
    <FormModal title="Reporter la relance" submitLabel="Reporter" onClose={onClose} onSubmit={() => save.mutateAsync({ due_at: new Date(due).toISOString() })}>
      {(errors) => <DueField value={due} onChange={setDue} error={errors.due_at} />}
    </FormModal>
  );
}

/** Compte rendu d'un appel Ringover. La relance n'est proposée que si l'appel est rattaché à une fiche. */
export function CallReportForm({ callId, title, linked, initial, onClose }: { callId: number; title: string; linked: boolean; initial?: { report: string | null; outcome: string | null }; onClose: () => void }) {
  const options = useApi<CrmOptions>(linked ? "/crm/options" : null).data;
  const [outcome, setOutcome] = useState(initial?.outcome ?? "");
  const [report, setReport] = useState(initial?.report ?? "");
  const [next, setNext] = useState(emptyNext);
  const save = useAction("post", `/calls/${callId}/report`);
  return (
    <FormModal title={title} submitLabel="Enregistrer" onClose={onClose} onSubmit={() => save.mutateAsync({ outcome: outcome || null, report: report.trim() || null, ...(linked ? nextPayload(next) : {}) })}>
      {(errors) => (
        <>
          {linked && <Outcomes value={outcome} onChange={setOutcome} options={options} />}
          <Field label="Compte rendu" error={errors.report}>
            <textarea className="input" rows={4} value={report} maxLength={5000} autoFocus onChange={(e) => setReport(e.target.value)} />
          </Field>
          {linked && <NextFields next={next} setNext={setNext} options={options} errors={errors} />}
        </>
      )}
    </FormModal>
  );
}
