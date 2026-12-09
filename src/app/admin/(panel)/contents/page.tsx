"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Table, Tabs } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";

type Content = { id: number; type: "page" | "faq" | "banner"; slug: string; title: string; body: string | null; position: number; published: boolean; published_at: string | null; updated_by: string | null; updated_at: string };
type Data = { contents: Content[]; types: Record<string, string> };

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3001";

/** Contenus du site PharmaConnect : pages, FAQ, bandeau d'annonce. */
export default function ContentsPage() {
  const [type, setType] = useState<"page" | "faq" | "banner">("page");
  const { data, error, isPending } = useApi<Data>("/contents");
  const [editing, setEditing] = useState<Content | "new" | null>(null);
  const [removing, setRemoving] = useState<Content | null>(null);
  const del = useAction<void>("delete", `/contents/${removing?.id}`);
  const items = (data?.contents ?? []).filter((c) => c.type === type);

  return (
    <>
      <PageHeader
        title="Contenus"
        subtitle="Pages d’information (À propos, CGU, confidentialité…), questions fréquentes et bandeau d’annonce du site. Seuls les contenus publiés sont visibles."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus size={15} /> Nouveau contenu
          </button>
        }
      />
      <Tabs value={type} onChange={setType} tabs={[["page", "Pages"], ["faq", "FAQ"], ["banner", "Bandeau"]]} />
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <Empty title="Aucun contenu">{type === "banner" ? "Le bandeau s’affiche en haut de toutes les pages du site (un seul publié à la fois)." : "Créez votre premier contenu."}</Empty>
        ) : (
          <Table head={["Titre", type === "page" ? "Adresse" : "Ordre", "État", "Modifié", ""]}>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="td font-medium">{c.title}</td>
                <td className="td text-muted">
                  {type === "page" ? (
                    c.published ? (
                      <a className="link font-mono text-[12px]" href={`${SITE}/pages/${c.slug}`} target="_blank" rel="noreferrer">
                        /pages/{c.slug}
                      </a>
                    ) : (
                      <span className="font-mono text-[12px]">/pages/{c.slug}</span>
                    )
                  ) : (
                    c.position
                  )}
                </td>
                <td className="td">{c.published ? <Badge tone="green">Publié</Badge> : <Badge>Brouillon</Badge>}</td>
                <td className="td whitespace-nowrap text-muted">
                  {date(c.updated_at)} {c.updated_by && `· ${c.updated_by}`}
                </td>
                <td className="td">
                  <div className="flex justify-end gap-1">
                    <button type="button" className="btn btn-secondary h-8 px-2.5 text-xs" onClick={() => setEditing(c)}>
                      Modifier
                    </button>
                    <button type="button" className="btn btn-ghost h-8 px-2.5 text-xs text-red-700" onClick={() => setRemoving(c)}>
                      Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <Editor content={editing === "new" ? null : editing} type={type} onClose={() => setEditing(null)} />}
      {removing && <ReasonDialog title={`Supprimer « ${removing.title} »`} description="Le contenu disparaît du site. Cette action est journalisée." confirmLabel="Supprimer" danger optional onConfirm={() => del.mutateAsync()} onClose={() => setRemoving(null)} />}
    </>
  );
}

function Editor({ content, type, onClose }: { content: Content | null; type: Content["type"]; onClose: () => void }) {
  const [f, setF] = useState({ type: content?.type ?? type, title: content?.title ?? "", slug: content?.slug ?? "", body: content?.body ?? "", position: String(content?.position ?? 0), published: content?.published ?? false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>(content ? "patch" : "post", content ? `/contents/${content.id}` : "/contents");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({ type: f.type, title: f.title, ...(f.slug ? { slug: f.slug } : {}), body: f.body || null, position: Number(f.position) || 0, published: f.published });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={content ? `Modifier « ${content.title} »` : "Nouveau contenu"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
          <Field label="Type">
            <select className="select w-full" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Content["type"] })} disabled={!!content}>
              <option value="page">Page</option>
              <option value="faq">Question de FAQ</option>
              <option value="banner">Bandeau d’annonce</option>
            </select>
          </Field>
          <Field label={f.type === "faq" ? "Question" : f.type === "banner" ? "Texte du bandeau" : "Titre"} error={errors.title}>
            <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={200} />
          </Field>
        </div>
        {f.type === "page" && (
          <Field label="Adresse (facultatif)" error={errors.slug} hint="Lettres minuscules, chiffres et tirets. Laissez vide pour la générer depuis le titre.">
            <input className="input font-mono" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} placeholder="conditions-generales" />
          </Field>
        )}
        {f.type !== "banner" && (
          <Field label={f.type === "faq" ? "Réponse" : "Texte de la page"} error={errors.body} hint="Texte simple : une ligne vide sépare les paragraphes.">
            <textarea className="input" rows={f.type === "page" ? 14 : 5} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          </Field>
        )}
        {f.type === "banner" && (
          <Field label="Lien ou précision (facultatif)" error={errors.body}>
            <input className="input" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-4">
          {f.type !== "banner" && (
            <Field label="Ordre d’affichage">
              <input className="input w-24" type="number" min={0} value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} />
            </Field>
          )}
          <label className="mt-5 flex items-center gap-2 text-[13px]">
            <input type="checkbox" className="size-4 accent-brand" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /> Publié sur le site
          </label>
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  );
}
