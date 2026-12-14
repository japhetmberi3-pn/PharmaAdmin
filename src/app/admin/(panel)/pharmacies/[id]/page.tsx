"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Ban, Building2, CheckCircle2, FileQuestion, Pencil, RotateCcw, UserPlus, Wand2, XCircle } from "lucide-react";
import { LocationPicker } from "@/components/maps/LocationPicker";
import { positionOf, type LatLngLiteral } from "@/lib/geo";
import { generatePassword } from "@/lib/password";
import { useAuth } from "@/components/AuthProvider";
import { History } from "@/components/History";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Dl, Empty, Field, Loading, Modal, PageHeader, Stat, StatusBadge, StockBadge, Table, Tabs } from "@/components/ui";
import { errorMessage, errorMessage as errMsg, fieldErrors } from "@/lib/api";
import { ACCOUNT, date, fcfa, num, ORDER_STATUS, ORDER_TYPE, VERIFICATION } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import type { HistoryEntry, Pharmacy } from "@/lib/types";
import { CertificationCard, CertifiedTag, type CertificationInfo } from "@/components/Certification";
import { PasswordInput } from "@/components/PasswordInput";

type Detail = {
  pharmacy: Pharmacy & { about: string | null };
  certification: CertificationInfo;
  stats: { products: number; out_of_stock: number; low_stock: number; orders: number; reservations: number; revenue: number };
  products: { id: number; name: string; price: string; stock: number; archived_at: string | null; updated_at: string; prescription_required: boolean }[];
  orders: { id: number; tracking_number: string | null; client: string | null; order_type: string; status: string; payment_status: string | null; total: number; created_at: string }[];
  history: HistoryEntry[];
  team: { id: number; name: string; email: string; role: { slug: string; name: string }; active: boolean; last_login_at: string | null }[];
};

type Dialog = null | "verified" | "rejected" | "documents_requested" | "suspend" | "reactivate" | "edit" | "owner";

export default function PharmacyPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data, error, isPending } = useApi<Detail>(`/pharmacies/${id}`);
  const [tab, setTab] = useState<"products" | "orders" | "team" | "position" | "history">("products");
  const [dialog, setDialog] = useState<Dialog>(null);

  const verify = useAction<{ decision: string; note?: string }>("post", `/pharmacies/${id}/verify`);
  const suspend = useAction<{ reason: string }>("post", `/pharmacies/${id}/suspend`);
  const reactivate = useAction<{ reason: string }>("post", `/pharmacies/${id}/reactivate`);
  const update = useAction<{ name: string; description: string; reason: string }>("patch", `/pharmacies/${id}`);

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  const p = data.pharmacy;
  const s = data.stats;
  const canValidate = can("pharmacies.validate");

  return (
    <>
      <Link href="/admin/pharmacies" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Pharmacies
      </Link>
      <PageHeader
        title={p.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge map={VERIFICATION} value={p.verification_status} />
            <StatusBadge map={ACCOUNT} value={p.account_status} />
            <CertifiedTag at={p.certified_at} />
            <span>Inscrite le {date(p.created_at)}</span>
          </span>
        }
        actions={
          <>
            {canValidate && p.verification_status !== "verified" && (
              <button type="button" className="btn btn-primary" onClick={() => setDialog("verified")}>
                <CheckCircle2 size={16} /> Valider
              </button>
            )}
            {canValidate && p.verification_status !== "documents_requested" && (
              <button type="button" className="btn btn-secondary" onClick={() => setDialog("documents_requested")}>
                <FileQuestion size={16} /> Demander des documents
              </button>
            )}
            {canValidate && p.verification_status !== "rejected" && (
              <button type="button" className="btn btn-danger" onClick={() => setDialog("rejected")}>
                <XCircle size={16} /> Refuser
              </button>
            )}
            {can("pharmacies.suspend") &&
              (p.account_status === "active" ? (
                <button type="button" className="btn btn-danger" onClick={() => setDialog("suspend")}>
                  <Ban size={16} /> Suspendre
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={() => setDialog("reactivate")}>
                  <RotateCcw size={16} /> Réactiver
                </button>
              ))}
            {can("pharmacies.edit") && (
              <button type="button" className="btn btn-ghost" onClick={() => setDialog("edit")}>
                <Pencil size={16} /> Modifier
              </button>
            )}
            <Link href={`/admin/officine/${p.id}/dashboard`} className="btn btn-secondary">
              <Building2 size={16} /> Espace de l’officine
            </Link>
          </>
        }
      />

      {p.account_status === "suspended" && (
        <div className="mb-4">
          <Alert>
            <strong>Pharmacie suspendue</strong> : ses produits ne sont plus visibles sur PharmaConnect. Motif : {p.suspension_reason ?? "—"}
          </Alert>
        </div>
      )}
      {p.verification_note && p.verification_status !== "verified" && (
        <div className="mb-4">
          <Alert tone="info">
            {p.verification_status === "rejected" ? "Motif du refus" : "Documents demandés"} : {p.verification_note}
          </Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <CertificationCard info={data.certification} />
        <Stat label="Produits" value={num(s.products)} hint={`${num(s.out_of_stock)} en rupture · ${num(s.low_stock)} stock faible`} />
        <Stat label="Commandes" value={num(s.orders)} />
        <Stat label="Réservations" value={num(s.reservations)} />
        <Stat label="Ventes (commandes terminées)" value={fcfa(s.revenue)} />
        <Stat label="Validation" value={p.verified_at ? date(p.verified_at) : "—"} hint={p.verified_by ? `par ${p.verified_by}` : undefined} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,380px)_1fr]">
        <Card title="Informations">
          <Dl
            rows={[
              ["Responsable", p.owner ? <>{p.owner.name}{p.owner.suspended && <> <Badge tone="red">compte suspendu</Badge></>}<br /><span className="text-muted">{p.owner.email}</span></> : "—"],
              ["Adresse", p.address],
              ["Quartier", p.neighborhood],
              ["Ville", p.city],
              ["Téléphone", p.phone],
              ["Horaires", p.hours],
              ["Présentation", p.about ? <span className="whitespace-pre-line">{p.about}</span> : null],
            ]}
          />
          {p.owner && can("users.view") && (
            <Link href={`/admin/users/${p.owner.id}`} className="link mt-4 inline-block text-sm">
              Voir le compte du responsable
            </Link>
          )}
        </Card>

        <div className="min-w-0">
          <Tabs value={tab} onChange={setTab} tabs={[["products", `Produits (${data.products.length})`], ["orders", `Commandes (${data.orders.length})`], ["team", `Équipe (${data.team.length})`], ["position", "Position"], ["history", "Historique"]]} />
          <Card padded={false}>
            {tab === "products" &&
              (data.products.length === 0 ? (
                <Empty title="Aucun produit" />
              ) : (
                <Table head={["Produit", "Prix", "Stock", "Ordonnance", "État", "Mis à jour"]}>
                  {data.products.map((pr) => (
                    <tr key={pr.id}>
                      <td className="td font-medium">{pr.name}</td>
                      <td className="td whitespace-nowrap tabular-nums">{fcfa(pr.price)}</td>
                      <td className="td">
                        <StockBadge stock={pr.stock} />
                      </td>
                      <td className="td">{pr.prescription_required ? <Badge tone="blue">Oui</Badge> : <span className="text-muted">Non</span>}</td>
                      <td className="td">{pr.archived_at ? <Badge>Archivé</Badge> : <Badge tone="green">Actif</Badge>}</td>
                      <td className="td whitespace-nowrap text-muted">{date(pr.updated_at)}</td>
                    </tr>
                  ))}
                </Table>
              ))}
            {tab === "orders" &&
              (data.orders.length === 0 ? (
                <Empty title="Aucune commande" />
              ) : (
                <Table head={["N° de suivi", "Client", "Type", "Montant (cette pharmacie)", "Statut", "Date"]}>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="td font-mono text-[13px]">{can("orders.view") ? <Link href={`/admin/orders/${o.id}`} className="link">{o.tracking_number ?? `#${o.id}`}</Link> : (o.tracking_number ?? `#${o.id}`)}</td>
                      <td className="td">{o.client ?? "—"}</td>
                      <td className="td">{ORDER_TYPE[o.order_type] ?? o.order_type}</td>
                      <td className="td whitespace-nowrap tabular-nums">{fcfa(o.total)}</td>
                      <td className="td">
                        <StatusBadge map={ORDER_STATUS} value={o.status} />
                      </td>
                      <td className="td whitespace-nowrap text-muted">{date(o.created_at)}</td>
                    </tr>
                  ))}
                </Table>
              ))}
            {tab === "team" && (
              <div>
                {can("pharmacies.edit") && (
                  <div className="flex justify-end px-5 pt-4">
                    <button type="button" className="btn btn-primary" onClick={() => setDialog("owner")}>
                      <UserPlus size={16} /> Nommer le titulaire
                    </button>
                  </div>
                )}
                {data.team.length === 0 ? (
                  <Empty title="Aucun compte d’officine">Nommez le pharmacien titulaire : il ajoutera ensuite ses employés depuis l’espace de son officine.</Empty>
                ) : (
                  <Table head={["Nom", "Rôle", "Statut", "Dernière connexion"]}>
                    {data.team.map((m) => (
                      <tr key={m.id}>
                        <td className="td">
                          <span className="font-medium">{m.name}</span>
                          <p className="text-xs text-muted">{m.email}</p>
                        </td>
                        <td className="td">{m.role.slug === "titulaire" ? <Badge tone="lime">{m.role.name}</Badge> : m.role.name}</td>
                        <td className="td">{m.active ? <Badge tone="green">Actif</Badge> : <Badge tone="red">Désactivé</Badge>}</td>
                        <td className="td whitespace-nowrap text-muted">{m.last_login_at ? date(m.last_login_at, true) : "jamais"}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </div>
            )}
            {tab === "position" && (
              <div className="p-5">
                <PositionEditor pharmacy={p} editable={can("pharmacies.edit")} />
              </div>
            )}
            {tab === "history" && (
              <div className="p-6">
                <History entries={data.history} />
              </div>
            )}
          </Card>
        </div>
      </div>

      {dialog === "verified" && (
        <ReasonDialog
          title="Valider l’inscription"
          description={<>La pharmacie <strong>{p.name}</strong> sera marquée comme vérifiée.</>}
          confirmLabel="Valider la pharmacie"
          optional
          onConfirm={(note) => verify.mutateAsync({ decision: "verified", ...(note ? { note } : {}) })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "documents_requested" && (
        <ReasonDialog
          title="Demander des documents"
          description="Précisez les pièces attendues (autorisation d’exercer, registre de commerce…)."
          confirmLabel="Envoyer la demande"
          minLength={3}
          placeholder="Documents demandés"
          onConfirm={(note) => verify.mutateAsync({ decision: "documents_requested", note })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "rejected" && (
        <ReasonDialog title="Refuser l’inscription" confirmLabel="Refuser" danger minLength={3} onConfirm={(note) => verify.mutateAsync({ decision: "rejected", note })} onClose={() => setDialog(null)} />
      )}
      {dialog === "suspend" && (
        <ReasonDialog
          title="Suspendre la pharmacie"
          description="Ses produits disparaissent immédiatement de la recherche et du catalogue PharmaConnect."
          confirmLabel="Suspendre"
          danger
          onConfirm={(reason) => suspend.mutateAsync({ reason })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "reactivate" && (
        <ReasonDialog title="Réactiver la pharmacie" confirmLabel="Réactiver" minLength={3} onConfirm={(reason) => reactivate.mutateAsync({ reason })} onClose={() => setDialog(null)} />
      )}
      {dialog === "owner" && <OwnerDialog shopId={p.id} onClose={() => setDialog(null)} />}
      {dialog === "edit" && <EditDialog pharmacy={p} onSave={(v) => update.mutateAsync(v)} onClose={() => setDialog(null)} />}
    </>
  );
}

/** La fiche est stockée en texte (« Adresse : … », « Téléphone : … ») comme sur le site PharmaConnect. */
function toDescription(f: { address: string; phone: string; hours: string; about: string }) {
  return [f.about.trim(), f.address.trim() && `Adresse : ${f.address.trim()}`, f.phone.trim() && `Téléphone : ${f.phone.trim()}`, f.hours.trim() && `Horaires : ${f.hours.trim()}`]
    .filter(Boolean)
    .join("\n");
}

function EditDialog({ pharmacy: p, onSave, onClose }: { pharmacy: Pharmacy; onSave: (v: { name: string; description: string; reason: string }) => Promise<unknown>; onClose: () => void }) {
  const [f, setF] = useState({ name: p.name, address: p.address ?? "", phone: p.phone ?? "", hours: p.hours ?? "", about: p.about ?? "" });
  const field = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value }) });

  return (
    <ReasonDialog title="Modifier les informations" confirmLabel="Enregistrer" minLength={3} onConfirm={(reason) => onSave({ name: f.name, description: toDescription(f), reason })} onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Nom de la pharmacie">
          <input className="input" {...field("name")} required />
        </Field>
        <Field label="Adresse" hint="Rue, quartier, ville (la ville en dernier)">
          <input className="input" {...field("address")} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Téléphone">
            <input className="input" {...field("phone")} />
          </Field>
          <Field label="Horaires">
            <input className="input" {...field("hours")} />
          </Field>
        </div>
        <Field label="Présentation">
          <textarea className="input" rows={2} {...field("about")} />
        </Field>
      </div>
    </ReasonDialog>
  );
}

function PositionEditor({ pharmacy, editable }: { pharmacy: Pharmacy; editable: boolean }) {
  const [position, setPosition] = useState<LatLngLiteral | null>(positionOf(pharmacy));
  const save = useAction<{ latitude: number | null; longitude: number | null }>("patch", `/pharmacies/${pharmacy.id}/location`);
  const [error, setError] = useState<string | null>(null);
  const stored = positionOf(pharmacy);
  const dirty = !!position && (!stored || stored.lat !== position.lat || stored.lng !== position.lng);

  const run = async (v: LatLngLiteral | null) => {
    setError(null);
    try {
      await save.mutateAsync({ latitude: v?.lat ?? null, longitude: v?.lng ?? null });
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {stored ? `Position enregistrée : ${stored.lat.toFixed(5)}, ${stored.lng.toFixed(5)}.` : "Pharmacie pas encore placée sur la carte : pas de plan d’accès ni d’itinéraire pour les clients."}
      </p>
      {editable ? <LocationPicker value={position} onChange={setPosition} address={pharmacy.address} /> : null}
      {error && <Alert>{error}</Alert>}
      {editable && (
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary" disabled={!dirty || save.isPending} onClick={() => run(position)}>
            Enregistrer la position
          </button>
          {stored && (
            <button type="button" className="btn btn-ghost" onClick={() => run(null)}>
              Retirer de la carte
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function OwnerDialog({ shopId, onClose }: { shopId: number; onClose: () => void }) {
  const [f, setF] = useState({ name: "", email: "", password: generatePassword() });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("post", `/pharmacies/${shopId}/owner`);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync(f);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errMsg(err));
    }
  };

  return (
    <Modal title="Nommer le pharmacien titulaire" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">Le titulaire gère son officine dans le back-office : produits, stocks, commandes, équipe. Il n’a pas accès aux modules MUZAYA.</p>
        <Field label="Nom complet" error={errors.name}>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </Field>
        <Field label="Adresse e-mail" error={errors.email} hint="Un compte existant est simplement nommé titulaire.">
          <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
        <Field label="Mot de passe provisoire" error={errors.password}>
          <div className="flex gap-2">
            <PasswordInput className="input font-mono" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
            <button type="button" className="btn btn-secondary shrink-0 px-3" onClick={() => setF({ ...f, password: generatePassword() })} title="Générer">
              <Wand2 size={16} />
            </button>
          </div>
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            Nommer
          </button>
        </div>
      </form>
    </Modal>
  );
}
