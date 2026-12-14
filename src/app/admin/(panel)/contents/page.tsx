"use client";

import { useState } from "react";
import { ImageIcon, Plus } from "lucide-react";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Table, Tabs } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { date } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { useQueryClient } from "@tanstack/react-query";

type Kind = "page" | "faq" | "banner" | "slide";
type Content = { id: number; type: Kind; slug: string; title: string; body: string | null; image_url: string | null; link: string | null; position: number; published: boolean; published_at: string | null; updated_by: string | null; updated_at: string };
type Data = { contents: Content[]; types: Record<string, string> };

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3001";

/** Contenus du site PharmaConnect : pages, FAQ, bandeau d'annonce, images du carrousel de l'accueil. */
export default function ContentsPage() {
  const [type, setType] = useState<Kind>("page");
  const { data, error, isPending } = useApi<Data>("/contents");
  const [editing, setEditing] = useState<Content | "new" | null>(null);
  const [removing, setRemoving] = useState<Content | null>(null);
  const del = useAction<void>("delete", `/contents/${removing?.id}`);
  const items = (data?.contents ?? []).filter((c) => c.type === type);

  return (
    <>
      <PageHeader
        title="Contenus"
        subtitle="Pages d’information (À propos, CGU, confidentialité…), questions fréquentes, bandeau d’annonce et images du carrousel de l’accueil. Seuls les contenus publiés sont visibles."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
            <Plus size={15} /> Nouveau contenu
          </button>
        }
      />
      <Tabs value={type} onChange={setType} tabs={[["page", "Pages"], ["faq", "FAQ"], ["banner", "Bandeau"], ["slide", "Images de l’accueil"]]} />
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-4">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <Empty title="Aucun contenu">{type === "banner" ? "Le bandeau s’affiche en haut de toutes les pages du site (un seul publié à la fois)." : type === "slide" ? "Ajoutez des images (promotions, campagnes de santé, nouvelles pharmacies…) : elles défilent dans la grande boîte de l’accueil du site. Sans image publiée, l’accueil affiche les pharmacies proches." : "Créez votre premier contenu."}</Empty>
        ) : (
          <Table head={["Titre", type === "page" ? "Adresse" : "Ordre", "État", "Modifié", ""]}>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="td font-medium">
                  <div className="flex items-center gap-3">
                    {c.type === "slide" &&
                      (c.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- miniature du contenu
                        <img src={c.image_url} alt="" className="h-10 w-16 shrink-0 rounded object-cover" />
                      ) : (
                        <span className="grid h-10 w-16 shrink-0 place-items-center rounded bg-paper text-muted" title="Pas encore de photo">
                          <ImageIcon size={16} />
                        </span>
                      ))}
                    <span>{c.title}</span>
                  </div>
                </td>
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
                <td className="td">{c.published ? (c.type === "slide" && !c.image_url ? <Badge tone="amber">Publié · sans photo</Badge> : <Badge tone="green">Publié</Badge>) : <Badge>Brouillon</Badge>}</td>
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
  const [f, setF] = useState({ type: content?.type ?? type, title: content?.title ?? "", slug: content?.slug ?? "", body: content?.body ?? "", link: content?.link ?? "", position: String(content?.position ?? 0), published: content?.published ?? false });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(content?.image_url ?? null);
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>(content ? "patch" : "post", content ? `/contents/${content.id}` : "/contents");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      const res = await save.mutateAsync({ type: f.type, title: f.title, ...(f.slug ? { slug: f.slug } : {}), body: f.body || null, ...(f.type === "slide" ? { link: f.link.trim() || null } : {}), position: Number(f.position) || 0, published: f.published });
      const id = content?.id ?? (res?.content as Content | undefined)?.id;
      if (f.type === "slide" && file && id) {
        setUploading(true);
        const form = new FormData();
        form.append("image", file);
        await api.post(`/contents/${id}/image`, form);
        await queryClient.invalidateQueries();
      }
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0] ?? null;
    setFile(chosen);
    if (chosen) setPreview(URL.createObjectURL(chosen));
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
              <option value="slide">Image de l’accueil</option>
            </select>
          </Field>
          <Field label={f.type === "faq" ? "Question" : f.type === "banner" ? "Texte du bandeau" : f.type === "slide" ? "Titre affiché sur l’image" : "Titre"} error={errors.title}>
            <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={200} />
          </Field>
        </div>
        {f.type === "page" && (
          <Field label="Adresse (facultatif)" error={errors.slug} hint="Lettres minuscules, chiffres et tirets. Laissez vide pour la générer depuis le titre.">
            <input className="input font-mono" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} placeholder="conditions-generales" />
          </Field>
        )}
        {f.type === "slide" && (
          <>
            <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
              <div>
                <p className="label">Photo</p>
                <label className="relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-line bg-paper text-center text-xs text-muted hover:border-ink/30">
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element -- aperçu local
                    <img src={preview} alt="Aperçu" className="absolute inset-0 size-full object-cover" />
                  ) : (
                    <span className="px-3">
                      <ImageIcon size={20} className="mx-auto mb-1" />
                      Choisir une photo
                    </span>
                  )}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
                </label>
                {errors.image && <p className="mt-1 text-xs text-red-700">{errors.image}</p>}
                <p className="mt-1 text-[11px] text-muted">JPEG, PNG ou WebP, 4 Mo max. Idéal : 1200 × 900 px. Le texte s’affiche en bas de l’image.</p>
              </div>
              <div className="space-y-3">
                <Field label="Sous-titre (facultatif)" error={errors.body}>
                  <input className="input" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={160} placeholder="Tests rapides disponibles dans les pharmacies partenaires" />
                </Field>
                <Field label="Lien du bouton « Découvrir » (facultatif)" error={errors.link} hint="Une page du site (/produits?q=coartem, /pharmacies…) ou une adresse https://.">
                  <input className="input font-mono" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="/produits?q=paracetamol" />
                </Field>
              </div>
            </div>
          </>
        )}
        {f.type !== "banner" && f.type !== "slide" && (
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
          <button type="submit" className="btn btn-primary" disabled={save.isPending || uploading}>
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  );
}
