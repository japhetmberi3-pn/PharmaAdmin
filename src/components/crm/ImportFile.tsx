"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Alert, Badge, Field, Modal, Table } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import type { CrmOptions } from "@/lib/crm";
import { useAction } from "@/lib/hooks";

type Line = { line: number; status: "new" | "duplicate" | "error"; reason: string | null; owner_id: number | null; data: Record<string, string> };
type Preview = { columns: Record<string, string>; rows: Line[]; counts: { new: number; duplicate: number; error: number } };

const STATUS: Record<Line["status"], [string, "green" | "gray" | "red"]> = { new: ["À créer", "green"], duplicate: ["Déjà suivie", "gray"], error: ["Erreur", "red"] };
const TEMPLATE = "Nom;Contact;Fonction;Téléphone;Téléphone 2;E-mail;Adresse;Quartier;Ville;Commercial;Observations\nPharmacie du Plateau;Dr Okemba;Titulaire;06 123 45 67;;;Avenue de la Paix;Plateau;Brazzaville;;\n";

/** Import d'une liste de pharmacies : aperçu (doublons, erreurs), puis création des fiches nouvelles. */
export function ImportFile({ options, onClose }: { options?: CrmOptions; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [owner, setOwner] = useState("");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const analyse = useAction<FormData>("post", "/crm/import/preview");
  const create = useAction<FormData>("post", "/crm/import");

  const form = (extra: Record<string, string> = {}) => {
    const fd = new FormData();
    if (file) fd.append("file", file);
    Object.entries(extra).forEach(([k, v]) => v && fd.append(k, v));
    return fd;
  };
  const template = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + TEMPLATE], { type: "text/csv;charset=utf-8" }));
    a.download = "modele-pharmacies.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Modal title="Importer des pharmacies" onClose={onClose} wide>
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        {!preview ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              analyse.mutateAsync(form()).then((r) => setPreview(r as unknown as Preview), (err) => setError(errorMessage(err)));
            }}
          >
            <Field label="Fichier Excel (.xlsx) ou CSV" hint="Une ligne de titres (Nom, Téléphone, Ville…), puis une ligne par pharmacie.">
              <input className="input" type="file" accept=".xlsx,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
            </Field>
            <div className="flex flex-wrap justify-between gap-2">
              <button type="button" className="btn btn-ghost" onClick={template}>
                <Download size={16} /> Modèle à remplir
              </button>
              <button className="btn btn-primary" disabled={!file || analyse.isPending}>
                <FileSpreadsheet size={16} /> {analyse.isPending ? "Lecture…" : "Vérifier le fichier"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 text-[13px]">
              <Badge tone="green">{preview.counts.new} à créer</Badge>
              <Badge>{preview.counts.duplicate} déjà suivie(s)</Badge>
              {!!preview.counts.error && <Badge tone="red">{preview.counts.error} en erreur</Badge>}
              <span className="text-muted">Colonnes lues : {Object.values(preview.columns).join(", ")}</span>
            </div>
            <div className="max-h-80 overflow-auto rounded-md border border-line">
              <Table head={["Ligne", "Pharmacie", "Téléphone", "Ville", ""]}>
                {preview.rows.map((r) => (
                  <tr key={r.line}>
                    <td className="td text-muted tabular-nums">{r.line}</td>
                    <td className="td font-medium">{r.data.name ?? "—"}</td>
                    <td className="td whitespace-nowrap">{r.data.phone ?? "—"}</td>
                    <td className="td">{r.data.city ?? "—"}</td>
                    <td className="td">
                      <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>
                      {r.reason && <p className="mt-0.5 text-xs text-muted">{r.reason}</p>}
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
            {preview.counts.new > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {!!options?.staff.length && (
                  <Field label="Confier à" hint="Sauf colonne « Commercial » remplie.">
                    <select className="input" value={owner} onChange={(e) => setOwner(e.target.value)}>
                      <option value="">Sans responsable</option>
                      {options.staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Origine">
                  <select className="input" value={source} onChange={(e) => setSource(e.target.value)}>
                    <option value="">Non précisée</option>
                    {Object.entries(options?.sources ?? {}).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setPreview(null)}>
                Autre fichier
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!preview.counts.new || create.isPending}
                onClick={() => {
                  setError(null);
                  create.mutateAsync(form({ owner_id: owner, source })).then(onClose, (err) => setError(errorMessage(err)));
                }}
              >
                <Upload size={16} /> {create.isPending ? "Import…" : `Créer ${preview.counts.new} fiche(s)`}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
