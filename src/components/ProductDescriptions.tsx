"use client";

import { useRef, useState } from "react";
import { Check, ImagePlus, Pencil, Pill, Search, Sparkles, Trash2, Volume2 } from "lucide-react";
import { ImageCropper } from "@/components/ImageCropper";
import { ACCEPT_ATTR, ACCEPTED } from "@/lib/image";
import { Alert, Badge, Empty, Loading, PageHeader, Pagination } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";

type Row = {
  key: number;
  name: string;
  dosage: string | null;
  dci: string | null;
  form: string | null;
  laboratory: string | null;
  description: string;
  image_url: string | null;
  different: boolean;
  products: number;
  pharmacies: number;
};
type Data = { data: Row[]; meta: { total: number; page: number; last_page: number; missing: number } };

/** Même phrase que le site quand aucune description n'est écrite (pharma-connect/src/lib/productText.ts). */
function autoDescription(m: Row): string {
  let s = `${m.name}${m.dosage && !m.name.includes(m.dosage) ? ` ${m.dosage}` : ""} est un médicament`;
  if (m.dci) s += ` à base de ${m.dci}`;
  if (m.form) s += `, présenté sous forme de ${m.form.toLowerCase()}`;
  if (m.laboratory) s += `, fabriqué par le laboratoire ${m.laboratory}`;
  return `${s}.`;
}

function listen(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fr-FR";
  const v = window.speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang));
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
}

/** Descriptions des médicaments affichées (et lues à voix haute) sur le site. */
export function ProductDescriptions() {
  const [q, setQ] = useState("");
  const [missing, setMissing] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isPending, error } = useApi<Data>("/product-descriptions", { q: q || undefined, missing: missing ? 1 : undefined, page });
  const [editing, setEditing] = useState<number | null>(null);

  return (
    <>
      <PageHeader
        title="Fiches des médicaments"
        subtitle="La photo et le texte affichés sur la fiche de chaque médicament (le texte est lu par le bouton « Écouter »). Ils s’appliquent à toutes les pharmacies qui vendent ce médicament (même nom, même dosage). Sans texte, le site affiche une description automatique."
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative block w-full max-w-md">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            className="input pl-9"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Chercher un médicament ou une molécule…"
            aria-label="Chercher un médicament"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={missing}
            onChange={(e) => {
              setMissing(e.target.checked);
              setPage(1);
            }}
          />
          Seulement sans description {data && <Badge tone="amber">{data.meta.missing}</Badge>}
        </label>
      </div>

      {error && <Alert>{errorMessage(error)}</Alert>}
      {isPending || !data ? (
        <Loading />
      ) : data.data.length === 0 ? (
        <Empty title="Aucun médicament">Essayez un autre nom.</Empty>
      ) : (
        <div className="space-y-3">
          {data.data.map((r) => (
            <DescriptionCard key={r.key} row={r} editing={editing === r.key} onEdit={() => setEditing(r.key)} onDone={() => setEditing(null)} />
          ))}
          <Pagination page={data.meta.page} lastPage={data.meta.last_page} total={data.meta.total} from={(data.meta.page - 1) * 25 + 1} to={Math.min(data.meta.page * 25, data.meta.total)} onPage={setPage} />
        </div>
      )}
    </>
  );
}

function DescriptionCard({ row: r, editing, onEdit, onDone }: { row: Row; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const [text, setText] = useState(r.description);
  const save = useAction<{ product_id: number; description: string }>("patch", "/product-descriptions");
  const shown = r.description || autoDescription(r);

  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
        <Photo row={r} />
        <div className="min-w-0">
          <p className="font-medium">
            {r.name} {r.dosage && <span className="text-muted">{r.dosage}</span>}
          </p>
          <p className="text-xs text-muted">
            {[r.dci, r.form, r.laboratory].filter(Boolean).join(" · ") || "Fiche incomplète"} · {r.pharmacies} pharmacie{r.pharmacies > 1 ? "s" : ""}
          </p>
        </div>
        </div>
        <div className="flex items-center gap-2">
          {r.description ? <Badge tone="green">Rédigée</Badge> : <Badge tone="gray">Automatique</Badge>}
          {r.different && <Badge tone="amber">Textes différents selon les pharmacies</Badge>}
        </div>
      </div>

      {editing ? (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutateAsync({ product_id: r.key, description: text.trim() }).then(onDone, () => {});
          }}
        >
          {save.error && <Alert>{errorMessage(save.error)}</Alert>}
          <textarea
            className="input min-h-28 py-2"
            value={text}
            maxLength={3000}
            autoFocus
            placeholder={autoDescription(r)}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="mt-1 text-xs text-muted">
            Écrivez simplement : à quoi il sert, pour qui, et une précaution utile. Laissez vide pour reprendre la description automatique.
            {r.different && " Enregistrer remplace le texte de toutes les pharmacies."}
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => listen(`${r.name}. ${text.trim() || autoDescription(r)}`)}>
              <Volume2 size={15} /> Écouter
            </button>
            <button type="button" className="btn btn-secondary" onClick={onDone}>
              Annuler
            </button>
            <button className="btn btn-primary" disabled={save.isPending}>
              <Check size={15} /> Enregistrer
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex items-start gap-3">
          <p className={`flex-1 text-sm whitespace-pre-line ${r.description ? "" : "text-muted italic"}`}>
            {!r.description && <Sparkles size={13} className="mr-1 inline text-muted" />}
            {shown}
          </p>
          <div className="flex shrink-0 gap-1">
            <button type="button" className="btn btn-ghost p-2" title="Écouter" aria-label="Écouter" onClick={() => listen(`${r.name}. ${shown}`)}>
              <Volume2 size={15} />
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setText(r.description);
                onEdit();
              }}
            >
              <Pencil size={14} /> {r.description ? "Modifier" : "Rédiger"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Photo du médicament : choix, recadrage carré, envoi sur toutes ses fiches. */
function Photo({ row: r }: { row: Row }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const upload = useAction<FormData>("post", () => `/product-descriptions/${r.key}/image`);
  const remove = useAction<Record<string, never>>("delete", `/product-descriptions/${r.key}/image`);
  const busy = upload.isPending || remove.isPending;
  const err = localError ?? (upload.error ? errorMessage(upload.error) : remove.error ? errorMessage(remove.error) : null);

  function choose(f: File | undefined) {
    setLocalError(null);
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) return setLocalError("Format non accepté : JPG, PNG ou WebP.");
    if (f.size > 25 * 1024 * 1024) return setLocalError("Image trop lourde (25 Mo maximum).");
    setFile(f);
  }

  return (
    <div className="flex w-20 shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        title={r.image_url ? "Changer la photo" : "Ajouter une photo"}
        aria-label={r.image_url ? `Changer la photo de ${r.name}` : `Ajouter une photo à ${r.name}`}
        className="group relative grid size-20 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-line bg-paper text-muted hover:border-brand"
      >
        {r.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL fournie par l'API (stockage Laravel)
          <img src={r.image_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <Pill size={26} strokeWidth={1.5} aria-hidden="true" />
        )}
        <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition group-hover:opacity-100">
          <ImagePlus size={20} aria-hidden="true" />
        </span>
        {busy && <span className="absolute inset-0 animate-pulse bg-white/60" />}
      </button>
      {r.image_url ? (
        <button type="button" disabled={busy} onClick={() => remove.mutate({})} className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline">
          <Trash2 size={11} /> Retirer
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="text-[11px] text-brand hover:underline">
          Ajouter une photo
        </button>
      )}
      {err && <p className="text-center text-[11px] text-red-700">{err}</p>}
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {file && (
        <ImageCropper
          file={file}
          aspect={1}
          outputWidth={1000}
          title={`Recadrer la photo : ${r.name}`}
          onCancel={() => setFile(null)}
          onConfirm={(cropped) => {
            setFile(null);
            const fd = new FormData();
            fd.append("image", cropped);
            upload.mutate(fd);
          }}
        />
      )}
    </div>
  );
}
