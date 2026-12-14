"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Moon, Pencil, Plus, Trash2, Truck, Zap, Clock } from "lucide-react";
import { Alert, Badge, Empty, Field, Loading, Modal } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";

/*
 * Services de livraison proposés au client à la commande (comme « Standard / Express / DHL »
 * sur les grands sites) : nom, logo, délai, prix, partenaire, ordre d'affichage.
 */

type Method = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  delay_label: string | null;
  kind: string;
  courier_id: number | null;
  partner: string | null;
  logo_url: string | null;
  active: boolean;
  position: number;
  orders: number;
};
type Partner = { id: number; name: string; kind: string };

const KINDS: [string, string][] = [
  ["standard", "Standard"],
  ["express", "Express"],
  ["scheduled", "Sur rendez-vous"],
  ["night", "De nuit"],
];
const ICONS: Record<string, typeof Truck> = { express: Zap, night: Moon, scheduled: Clock };

export function DeliveryMethods({ canManage }: { canManage: boolean }) {
  const { data, isLoading } = useApi<{ methods: Method[]; partners: Partner[] }>("/delivery-methods");
  const [editing, setEditing] = useState<Method | "new" | null>(null);
  const [removing, setRemoving] = useState<Method | null>(null);
  const update = useAction<{ id: number; active?: boolean; position?: number }>("patch", (v) => `/delivery-methods/${v.id}`);

  if (isLoading || !data) return <Loading />;
  const list = data.methods;

  const move = (i: number, dir: -1 | 1) => {
    const other = list[i + dir];
    if (!other) return;
    update.mutate({ id: list[i].id, position: other.position });
    update.mutate({ id: other.id, position: list[i].position });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">
          Ce que le client voit au moment de commander, avec le logo, le délai et le prix. Le prix du service choisi devient les frais de
          livraison de la commande. Le premier de la liste est présélectionné.
        </p>
        {canManage && (
          <button className="btn-primary" onClick={() => setEditing("new")}>
            <Plus size={16} /> Nouveau service
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <Empty title="Aucun service de livraison">Créez au moins un service (par exemple « Livraison standard »).</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((m, i) => {
            const Icon = ICONS[m.kind] ?? Truck;
            return (
              <div key={m.id} className={`flex items-start gap-3 rounded-xl border bg-white p-4 ${m.active ? "border-line" : "border-dashed border-line opacity-70"}`}>
                {m.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.logo_url} alt="" className="size-12 shrink-0 rounded-lg border border-line object-contain p-1" />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                    <Icon size={20} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{m.name}</span>
                    {m.active ? <Badge tone="green">Proposé</Badge> : <Badge tone="gray">Masqué</Badge>}
                    {i === 0 && m.active && <Badge tone="blue">Par défaut</Badge>}
                  </div>
                  <p className="mt-0.5 text-sm">
                    <span className="font-semibold">{m.price === 0 ? "Gratuit" : fcfa(m.price)}</span>
                    {m.delay_label && <span className="text-muted"> · {m.delay_label}</span>}
                    {m.partner && <span className="text-muted"> · Livré par {m.partner}</span>}
                  </p>
                  {m.description && <p className="mt-0.5 text-xs text-muted">{m.description}</p>}
                  <p className="mt-1 text-xs text-muted">{m.orders} commande{m.orders > 1 ? "s" : ""} avec ce service</p>
                </div>
                {canManage && (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                      <input type="checkbox" checked={m.active} onChange={(e) => update.mutate({ id: m.id, active: e.target.checked })} /> Proposé
                    </label>
                    <div className="flex gap-0.5">
                      <button className="btn-ghost p-1.5" title="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp size={15} />
                      </button>
                      <button className="btn-ghost p-1.5" title="Descendre" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown size={15} />
                      </button>
                      <button className="btn-ghost p-1.5" title="Modifier" onClick={() => setEditing(m)}>
                        <Pencil size={15} />
                      </button>
                      <button className="btn-ghost p-1.5 text-red-700" title="Supprimer" onClick={() => setRemoving(m)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editing && <MethodDialog method={editing === "new" ? null : editing} partners={data.partners} onClose={() => setEditing(null)} />}
      {removing && <RemoveDialog method={removing} onClose={() => setRemoving(null)} />}
    </>
  );
}

function MethodDialog({ method, partners, onClose }: { method: Method | null; partners: Partner[]; onClose: () => void }) {
  const [f, setF] = useState({
    name: method?.name ?? "",
    description: method?.description ?? "",
    price: String(method?.price ?? 1000),
    delay_label: method?.delay_label ?? "",
    kind: method?.kind ?? "standard",
    courier_id: method?.courier_id ? String(method.courier_id) : "",
    active: method?.active ?? true,
  });
  const [logo, setLogo] = useState<File | null>(null);
  const save = useAction<Record<string, unknown>>(method ? "patch" : "post", method ? `/delivery-methods/${method.id}` : "/delivery-methods");
  const upload = useAction<FormData>("post", (fd) => `/delivery-methods/${fd.get("id")}/logo`);
  const errs = { ...fieldErrors(upload.error), ...fieldErrors(save.error) };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await save.mutateAsync({
      ...f,
      price: Number(f.price || 0),
      courier_id: f.courier_id ? Number(f.courier_id) : null,
      description: f.description || null,
      delay_label: f.delay_label || null,
    });
    const id = method?.id ?? (r.method as { id: number }).id;
    if (logo) {
      const fd = new FormData();
      fd.append("id", String(id));
      fd.append("logo", logo);
      await upload.mutateAsync(fd);
    }
    onClose();
  }

  return (
    <Modal title={method ? `Modifier « ${method.name} »` : "Nouveau service de livraison"} onClose={onClose}>
      <form onSubmit={(e) => submit(e).catch(() => {})} className="space-y-4">
        {(save.error || upload.error) && <Alert>{errorMessage(save.error ?? upload.error)}</Alert>}
        <Field label="Nom affiché au client" error={errs?.name} hint="Par exemple : Livraison standard, Express 1 h, Livraison de nuit.">
          <input className="input" required maxLength={80} value={f.name} onChange={set("name")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prix (FCFA)" error={errs?.price} hint="0 = livraison gratuite">
            <input className="input" type="number" min={0} max={100000} step={50} required value={f.price} onChange={set("price")} />
          </Field>
          <Field label="Délai annoncé" error={errs?.delay_label} hint="Par exemple : Dans la journée, En 1 heure">
            <input className="input" maxLength={60} value={f.delay_label} onChange={set("delay_label")} />
          </Field>
          <Field label="Type">
            <select className="input" value={f.kind} onChange={set("kind")}>
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Partenaire de livraison" error={errs?.courier_id} hint="Société affichée « Livré par… » (facultatif)">
            <select className="input" value={f.courier_id} onChange={set("courier_id")}>
              <option value="">— Livreurs PharmaConnect —</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.kind === "company" ? " (société)" : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Précision (facultatif)" error={errs?.description} hint="Par exemple : Brazzaville uniquement, commandes avant 16 h.">
          <input className="input" maxLength={255} value={f.description} onChange={set("description")} />
        </Field>
        <Field label="Logo (facultatif)" error={errs?.logo} hint="PNG, JPEG ou WebP, 1 Mo au maximum. Utilisez seulement un logo que vous avez le droit d'afficher.">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line p-3 text-sm hover:border-brand/40">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={URL.createObjectURL(logo)} alt="" className="size-10 rounded object-contain" />
            ) : method?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={method.logo_url} alt="" className="size-10 rounded object-contain" />
            ) : (
              <ImagePlus size={20} className="text-muted" />
            )}
            <span>{logo ? logo.name : method?.logo_url ? "Remplacer le logo" : "Choisir une image"}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Proposer ce service aux clients
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn-primary" disabled={save.isPending || upload.isPending}>
            {method ? "Enregistrer" : "Créer le service"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function RemoveDialog({ method, onClose }: { method: Method; onClose: () => void }) {
  const remove = useAction<{ id: number }>("delete", (v) => `/delivery-methods/${v.id}`);
  const used = method.orders > 0;
  return (
    <Modal title={`Supprimer « ${method.name} » ?`} onClose={onClose}>
      <div className="space-y-4">
        {remove.error && <Alert>{errorMessage(remove.error)}</Alert>}
        {used ? (
          <Alert tone="info">
            Ce service a déjà servi pour {method.orders} commande{method.orders > 1 ? "s" : ""} : il ne peut pas être supprimé. Décochez
            « Proposé » pour le masquer aux clients.
          </Alert>
        ) : (
          <p className="text-sm">Les clients ne le verront plus. Cette suppression est définitive.</p>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose}>
            Non, annuler
          </button>
          {!used && (
            <button className="btn-danger" disabled={remove.isPending} onClick={() => remove.mutateAsync({ id: method.id }).then(onClose, () => {})}>
              Supprimer
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
