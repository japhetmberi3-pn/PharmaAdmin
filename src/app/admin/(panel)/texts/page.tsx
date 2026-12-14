"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { Alert, Badge, Card, Loading, PageHeader, Tabs } from "@/components/ui";
import { ProductDescriptions } from "@/components/ProductDescriptions";
import { errorMessage } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";

type Text = { key: string; group: string; label: string; default: string; max: number; value: string; modified: boolean };
type Data = { groups: { key: string; title: string; description: string }[]; texts: Text[] };

/** Textes du site PharmaConnect : titres, boutons et mentions, modifiables sans toucher au code. */
export default function TextsPage() {
  const [tab, setTab] = useState<"texts" | "products">("texts");
  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["texts", "Textes et aide guidée"],
          ["products", "Photos et descriptions des médicaments"],
        ]}
      />
      {tab === "texts" ? <SiteTexts /> : <ProductDescriptions />}
    </>
  );
}

function SiteTexts() {
  const { data, error, isPending } = useApi<Data>("/texts");
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  return <Editor data={data} />;
}

function Editor({ data }: { data: Data }) {
  const initial = useMemo(() => Object.fromEntries(data.texts.map((t) => [t.key, t.value])), [data]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const save = useAction<{ texts: Record<string, string> }>("patch", "/texts");
  const changed = Object.keys(values).filter((k) => values[k] !== initial[k]);
  const needle = q.trim().toLowerCase();
  const visible = (t: Text) => !needle || [t.label, t.value, t.default].some((s) => s.toLowerCase().includes(needle));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      // Seuls les textes modifiés sont envoyés (et journalisés) ; un texte vide reprend le texte d'origine.
      await save.mutateAsync({ texts: Object.fromEntries(changed.map((k) => [k, values[k].trim()])) });
    } catch (err) {
      const raw = (err as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors ?? {};
      setErrors(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.replace(/^texts\./, ""), v[0]])));
      setError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit}>
      <PageHeader
        title="Textes du site"
        subtitle="Titres, boutons et mentions affichés sur PharmaConnect. Un texte vidé reprend son texte d’origine. Chaque modification est enregistrée dans le journal."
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
      <label className="relative mb-4 block max-w-md">
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un texte…" aria-label="Chercher un texte" />
      </label>
      <div className="grid gap-4 xl:grid-cols-2">
        {data.groups
          .filter((g) => data.texts.some((t) => t.group === g.key && visible(t)))
          .map((g) => (
            <Card key={g.key} title={g.title}>
              <p className="-mt-1 mb-4 text-xs text-muted">{g.description}</p>
              <div className="space-y-4">
                {data.texts
                  .filter((t) => t.group === g.key && visible(t))
                  .map((t) => (
                    <TextField key={t.key} text={t} value={values[t.key]} error={errors[t.key]} onChange={(v) => setValues({ ...values, [t.key]: v })} />
                  ))}
              </div>
            </Card>
          ))}
      </div>
    </form>
  );
}

function TextField({ text: t, value, error, onChange }: { text: Text; value: string; error?: string; onChange: (v: string) => void }) {
  const isDefault = value.trim() === "" || value.trim() === t.default;
  const long = t.max > 120;
  const id = `text-${t.key}`;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="label mb-0">
          {t.label}
        </label>
        <span className="flex items-center gap-2">
          {!isDefault && <Badge tone="blue">Modifié</Badge>}
          {!isDefault && (
            <button type="button" className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-muted hover:text-ink" onClick={() => onChange(t.default)} title={`Texte d’origine : ${t.default}`}>
              <RotateCcw size={12} /> Texte d’origine
            </button>
          )}
        </span>
      </div>
      {long ? (
        <textarea id={id} className="input min-h-20 py-2" value={value} maxLength={t.max} placeholder={t.default} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} className="input" value={value} maxLength={t.max} placeholder={t.default} onChange={(e) => onChange(e.target.value)} />
      )}
      <span className="mt-1 flex justify-between gap-2 text-xs">
        <span className="text-red-700">{error}</span>
        <span className={value.length > t.max * 0.9 ? "text-amber-800" : "text-muted"}>
          {value.length} / {t.max}
        </span>
      </span>
    </div>
  );
}
