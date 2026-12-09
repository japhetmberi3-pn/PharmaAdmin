"use client";

import { useMemo, useState } from "react";
import { Globe } from "lucide-react";
import { Alert, Card, Field, Loading, PageHeader } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";

type Def = { key: string; group: string; label: string; type: "string" | "text" | "int" | "bool" | "email" | "phone" | "url" | "list"; public: boolean; help: string | null; default: string | number | boolean | null };
type Data = { values: Record<string, string | number | boolean | null>; groups: { key: string; title: string; description: string }[]; definitions: Def[] };

/** Paramètres de la plateforme : chaque réglage agit réellement sur PharmaConnect. */
export default function SettingsPage() {
  const { data, error, isPending } = useApi<Data>("/settings");
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  // Réponse d'une ancienne version (onglet resté ouvert pendant une mise à jour) : on recharge.
  if (!Array.isArray(data.groups) || !data.definitions?.every((d) => d.group)) {
    return (
      <Alert tone="info">
        Les paramètres ont été mis à jour.{" "}
        <button type="button" className="link" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </Alert>
    );
  }
  return <Form data={data} />;
}

const asText = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function Form({ data }: { data: Data }) {
  const initial = useMemo(() => Object.fromEntries(data.definitions.map((d) => [d.key, d.type === "bool" ? Boolean(data.values[d.key]) : asText(data.values[d.key])])), [data]);
  const [values, setValues] = useState<Record<string, string | boolean>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("patch", "/settings");
  const changed = Object.keys(values).filter((k) => values[k] !== initial[k]);
  const defs = Object.fromEntries(data.definitions.map((d) => [d.key, d]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    // Seuls les réglages modifiés sont envoyés (et journalisés).
    const payload = Object.fromEntries(
      changed.map((k) => {
        const d = defs[k];
        const v = values[k];
        if (d.type === "bool") return [k, v];
        if (d.type === "int") return [k, v === "" ? null : Number(v)];
        return [k, typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v];
      }),
    );
    try {
      await save.mutateAsync(payload);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit}>
      <PageHeader
        title="Paramètres"
        subtitle="Réglages de PharmaConnect. Chaque paramètre agit réellement sur la plateforme ; chaque modification est enregistrée dans le journal."
        actions={
          <>
            {changed.length > 0 && <span className="text-[12px] text-amber-800">{changed.length} modification(s) non enregistrée(s)</span>}
            <button type="button" className="btn btn-ghost" disabled={!changed.length} onClick={() => setValues(initial)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={save.isPending || !changed.length}>
              {save.isPending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </>
        }
      />
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {data.groups.map((g) => (
          <Card key={g.key} title={g.title}>
            <p className="-mt-1 mb-4 text-xs text-muted">{g.description}</p>
            <div className="space-y-4">
              {data.definitions
                .filter((d) => d.group === g.key)
                .map((d) => (
                  <Setting key={d.key} def={d} value={values[d.key]} error={errors[d.key]} onChange={(v) => setValues({ ...values, [d.key]: v })} />
                ))}
            </div>
          </Card>
        ))}
      </div>
    </form>
  );
}

function Setting({ def: d, value, error, onChange }: { def: Def; value: string | boolean; error?: string; onChange: (v: string | boolean) => void }) {
  const badge = d.public && (
    <span className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-[10px] font-normal text-muted" title="Visible ou utilisé sur le site PharmaConnect">
      <Globe size={10} /> site
    </span>
  );

  if (d.type === "bool") {
    return (
      <div>
        <label className="flex cursor-pointer items-start justify-between gap-4">
          <span className="text-[13px] font-medium">
            {d.label}
            {badge}
            {d.help && <span className="mt-0.5 block text-xs font-normal text-muted">{d.help}</span>}
          </span>
          <button type="button" role="switch" aria-checked={Boolean(value)} aria-label={d.label} onClick={() => onChange(!value)} className={`relative mt-0.5 h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${value ? "bg-brand" : "bg-gray-300"}`}>
            <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${value ? "left-[18px]" : "left-0.5"}`} />
          </button>
        </label>
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  const placeholder = d.default !== null && d.default !== "" ? `Par défaut : ${d.default}` : undefined;
  const input =
    d.type === "text" ? (
      <textarea className="input" rows={3} value={String(value)} onChange={(e) => onChange(e.target.value)} maxLength={300} placeholder={placeholder} />
    ) : (
      <input
        className="input"
        type={d.type === "int" ? "number" : d.type === "email" ? "email" : d.type === "url" ? "url" : d.type === "phone" ? "tel" : "text"}
        min={d.type === "int" ? 0 : undefined}
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? (d.type === "url" ? "https://…" : undefined)}
      />
    );

  return (
    <Field label={d.label} error={error} hint={d.help ?? undefined}>
      {badge && <span className="-mt-1 mb-1 block">{badge}</span>}
      {input}
    </Field>
  );
}
