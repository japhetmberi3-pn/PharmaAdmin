"use client";

import { useState } from "react";
import { AlertTriangle, Building2, Copy, History as HistoryIcon, KeyRound, Pencil, Plus, Power, ShieldOff, Trash2, UserPlus, Wand2, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, SearchInput, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { ago, date } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { generatePassword } from "@/lib/password";
import type { Admin, LoginLog, Paginated, Pharmacy, PermissionDef, Role, StaffAssignment } from "@/lib/types";

type Kind = "all" | "platform" | "pharmacy";
type Dialog = { kind: "create" } | { kind: "edit" | "toggle" | "password" | "logins" | "twofactor" | "assignments" | "delete"; admin: Admin } | null;
type RolesData = { roles: Role[]; permissions: Record<string, PermissionDef[]> };

/**
 * Personnel : le super administrateur et l'administrateur enregistrent chaque personne qui
 * accède au back-office — équipe PharmaConnect (un rôle) ou employés d'officine (un rôle par pharmacie).
 */
export default function PersonnelPage() {
  const { user } = useAuth();
  const [kind, setKind] = useState<Kind>("all");
  const [search, setSearch] = useState("");
  const [shopId, setShopId] = useState("");
  const staff = useApi<Admin[]>("/administrators", { type: kind === "all" ? undefined : kind, search: search || undefined, shop_id: shopId || undefined });
  const roles = useApi<RolesData>("/roles");
  const shops = useApi<Paginated<Pharmacy>>("/pharmacies", { per_page: 100 });
  const [dialog, setDialog] = useState<Dialog>(null);
  const superAdmin = user?.role?.slug === "super_admin";
  const platformRoles = (roles.data?.roles ?? []).filter((r) => r.scope === "platform" && (superAdmin || r.slug !== "super_admin"));
  const pharmacyRoles = (roles.data?.roles ?? []).filter((r) => r.scope === "pharmacy");
  const pharmacies = shops.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Personnel"
        subtitle="Chaque personne qui se connecte au back-office est enregistrée ici. Son rôle décide de ce qu’elle voit : l’équipe PharmaConnect selon son rôle, un employé seulement sa pharmacie, le titulaire toute sa pharmacie."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "create" })}>
            <UserPlus size={16} /> Enregistrer une personne
          </button>
        }
      />
      <Tabs<Kind> value={kind} onChange={setKind} tabs={[["all", "Tout le personnel"], ["platform", "Équipe PharmaConnect"], ["pharmacy", "Employés d’officine"]]} />
      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder="Nom ou e-mail…" />
        <select className="select" value={shopId} onChange={(e) => setShopId(e.target.value)} aria-label="Pharmacie">
          <option value="">Toutes les pharmacies</option>
          {pharmacies.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Toolbar>

      <Card padded={false}>
        {staff.isPending ? (
          <Loading />
        ) : staff.error || !staff.data ? (
          <div className="p-5">
            <Alert>{errorMessage(staff.error)}</Alert>
          </div>
        ) : staff.data.length === 0 ? (
          <Empty title="Personne ne correspond">Cliquez sur « Enregistrer une personne » pour créer un compte.</Empty>
        ) : (
          <Table head={["Nom", "Accès", "Statut", "Dernière connexion", ""]}>
            {staff.data.map((a) => {
              const self = a.id === user?.id;
              return (
                <tr key={a.id}>
                  <td className="td">
                    <span className="font-medium">{a.name}</span> {self && <Badge tone="lime">vous</Badge>}
                    <p className="text-xs text-muted">{a.email}</p>
                  </td>
                  <td className="td">
                    <Access admin={a} />
                  </td>
                  <td className="td">
                    {a.active ? <Badge tone="green">Actif</Badge> : <Badge tone="red">Désactivé</Badge>}
                    {!a.active && a.deactivation_reason && <p className="mt-1 max-w-[220px] text-xs text-muted">{a.deactivation_reason}</p>}
                    <p className="mt-1">{a.two_factor ? <Badge tone="green">Double authentification</Badge> : <span className="text-xs text-muted">Sans double authentification</span>}</p>
                  </td>
                  <td className="td whitespace-nowrap text-muted">
                    {ago(a.last_login_at)}
                    {a.last_login_ip && <p className="font-mono text-xs">{a.last_login_ip}</p>}
                  </td>
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      <IconButton label="Modifier (nom, rôle d’équipe)" onClick={() => setDialog({ kind: "edit", admin: a })} icon={Pencil} />
                      {a.role?.slug !== "super_admin" && <IconButton label="Pharmacies et rôles d’officine" onClick={() => setDialog({ kind: "assignments", admin: a })} icon={Building2} />}
                      <IconButton label="Historique des connexions" onClick={() => setDialog({ kind: "logins", admin: a })} icon={HistoryIcon} />
                      {!self && (
                        <>
                          <IconButton label="Réinitialiser le mot de passe" onClick={() => setDialog({ kind: "password", admin: a })} icon={KeyRound} />
                          {a.two_factor && <IconButton label="Réinitialiser la double authentification (téléphone perdu)" onClick={() => setDialog({ kind: "twofactor", admin: a })} icon={ShieldOff} />}
                          <IconButton label={a.active ? "Désactiver" : "Réactiver"} onClick={() => setDialog({ kind: "toggle", admin: a })} icon={Power} danger={a.active} />
                          {(superAdmin || a.role?.slug !== "super_admin") && <IconButton label="Supprimer ce membre" onClick={() => setDialog({ kind: "delete", admin: a })} icon={Trash2} danger />}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {dialog?.kind === "create" && <CreateDialog platformRoles={platformRoles} pharmacyRoles={pharmacyRoles} pharmacies={pharmacies} onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <EditDialog admin={dialog.admin} self={dialog.admin.id === user?.id} roles={platformRoles} onClose={() => setDialog(null)} />}
      {dialog?.kind === "assignments" && (
        <AssignmentsDialog admin={staff.data?.find((s) => s.id === dialog.admin.id) ?? dialog.admin} pharmacyRoles={pharmacyRoles} pharmacies={pharmacies} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "delete" && <DeleteDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "toggle" && <ToggleDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "password" && <PasswordDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "twofactor" && <TwoFactorResetDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "logins" && <LoginsDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
    </>
  );
}

/** Ce que la personne peut ouvrir : son rôle d'équipe et/ou ses pharmacies. */
function Access({ admin }: { admin: Admin }) {
  const list = admin.assignments ?? [];
  if (!admin.role && list.length === 0) return <span className="text-xs text-red-700">Aucun accès : attribuez un rôle</span>;
  return (
    <div className="space-y-1">
      {admin.role && (
        <p>
          <Badge tone={admin.role.slug === "super_admin" ? "lime" : "gray"}>{admin.role.slug === "super_admin" ? "Tout le système" : "Équipe PharmaConnect"}</Badge> <span className="text-sm">{admin.role.name}</span>
        </p>
      )}
      {list.map((m) => (
        <p key={m.id} className={`text-sm ${m.active ? "" : "text-muted line-through"}`}>
          <Building2 size={13} className="mr-1 inline text-muted" />
          {m.shop.name} · <span className={m.role?.slug === "titulaire" ? "font-medium" : ""}>{m.role?.name}</span>
        </p>
      ))}
    </div>
  );
}

function IconButton({ label, onClick, icon: Icon, danger }: { label: string; onClick: () => void; icon: typeof Pencil; danger?: boolean }) {
  return (
    <button type="button" className={`btn btn-ghost size-9 px-0 ${danger ? "hover:text-red-700" : ""}`} onClick={onClick} aria-label={label} title={label}>
      <Icon size={16} />
    </button>
  );
}

function PasswordInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2">
      <input className="input font-mono" value={value} onChange={(e) => onChange(e.target.value)} minLength={10} required autoComplete="new-password" />
      <button type="button" className="btn btn-secondary shrink-0 px-3" onClick={() => onChange(generatePassword())} title="Générer">
        <Wand2 size={16} />
      </button>
      <button type="button" className="btn btn-secondary shrink-0 px-3" onClick={() => navigator.clipboard?.writeText(value)} title="Copier" disabled={!value}>
        <Copy size={16} />
      </button>
    </div>
  );
}

type Line = { shop_id: string; role_id: string };

function CreateDialog({ platformRoles, pharmacyRoles, pharmacies, onClose }: { platformRoles: Role[]; pharmacyRoles: Role[]; pharmacies: Pharmacy[]; onClose: () => void }) {
  const [where, setWhere] = useState<"platform" | "pharmacy">("pharmacy");
  const [f, setF] = useState({ name: "", email: "", role_id: "", password: generatePassword() });
  const [lines, setLines] = useState<Line[]>([{ shop_id: "", role_id: "" }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const create = useAction<Record<string, unknown>>("post", "/administrators");
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await create.mutateAsync({
        name: f.name,
        email: f.email,
        password: f.password,
        ...(where === "platform" ? { role_id: Number(f.role_id) } : { assignments: lines.map((l) => ({ shop_id: Number(l.shop_id), role_id: Number(l.role_id) })) }),
      });
      setDone(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  if (done) {
    return (
      <Modal title="Compte créé" onClose={onClose}>
        <Alert tone="success">Transmettez ces identifiants à la personne par un canal sûr (en main propre, WhatsApp). Le mot de passe ne sera plus affiché.</Alert>
        <dl className="mt-4 space-y-2 rounded-md border border-line p-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">Adresse du back-office</dt><dd className="font-medium">{typeof window !== "undefined" ? `${window.location.origin}/admin/login` : ""}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">E-mail</dt><dd className="font-medium">{f.email}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Mot de passe provisoire</dt><dd className="font-mono font-medium">{f.password}</dd></div>
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(`Back-office PharmaConnect : ${window.location.origin}/admin/login\nE-mail : ${f.email}\nMot de passe provisoire : ${f.password}`)}>
            <Copy size={15} /> Copier
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>Terminé</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Enregistrer une personne" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom complet" error={errors.name}>
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </Field>
          <Field label="Adresse e-mail (identifiant de connexion)" error={errors.email}>
            <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Où travaille-t-elle ?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["pharmacy", "Dans une pharmacie", "Caissier, gestionnaire, titulaire… : ne voit que sa pharmacie."], ["platform", "Dans l’équipe PharmaConnect", "Support, finance, administrateur… : selon son rôle, sur toute la plateforme."]] as const).map(([v, label, hint]) => (
              <label key={v} className={`cursor-pointer rounded-md border p-3 text-sm ${where === v ? "border-brand bg-brand-soft/40" : "border-line"}`}>
                <input type="radio" name="where" className="mr-2 accent-brand" checked={where === v} onChange={() => setWhere(v)} />
                <span className="font-medium">{label}</span>
                <span className="mt-1 block text-xs text-muted">{hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {where === "platform" ? (
          <Field label="Rôle dans l’équipe" error={errors.role_id}>
            <select className="select w-full" value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })} required>
              <option value="">Choisir un rôle…</option>
              {platformRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div className="space-y-2">
            <p className="text-sm font-medium">Pharmacie et rôle</p>
            {lines.map((l, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <select className="select min-w-0 flex-1" value={l.shop_id} onChange={(e) => setLine(i, { shop_id: e.target.value })} required aria-label="Pharmacie">
                  <option value="">Pharmacie…</option>
                  {pharmacies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select className="select min-w-0 flex-1" value={l.role_id} onChange={(e) => setLine(i, { role_id: e.target.value })} required aria-label="Rôle dans la pharmacie">
                  <option value="">Rôle…</option>
                  {pharmacyRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                {lines.length > 1 && (
                  <button type="button" className="btn btn-ghost size-10 px-0" aria-label="Retirer cette pharmacie" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    <X size={16} />
                  </button>
                )}
                {(errors[`assignments.${i}.shop_id`] || errors[`assignments.${i}.role_id`]) && <p className="w-full text-xs text-red-700">{errors[`assignments.${i}.shop_id`] ?? errors[`assignments.${i}.role_id`]}</p>}
              </div>
            ))}
            <button type="button" className="btn btn-ghost h-9 text-sm" onClick={() => setLines([...lines, { shop_id: "", role_id: "" }])}>
              <Plus size={15} /> Elle travaille aussi dans une autre pharmacie
            </button>
          </div>
        )}
        <Field label="Mot de passe provisoire" error={errors.password} hint="10 caractères minimum, lettres et chiffres. La personne le changera dans « Mon compte ».">
          <PasswordInput value={f.password} onChange={(password) => setF({ ...f, password })} />
        </Field>
        {error && !Object.keys(errors).length && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>
            {create.isPending ? "Création…" : "Créer le compte"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({ admin, self, roles, onClose }: { admin: Admin; self: boolean; roles: Role[]; onClose: () => void }) {
  const [name, setName] = useState(admin.name);
  const [roleId, setRoleId] = useState(String(admin.role?.id ?? ""));
  const update = useAction<Record<string, unknown>>("patch", `/administrators/${admin.id}`);

  return (
    <ReasonDialog
      title={`Modifier ${admin.name}`}
      confirmLabel="Enregistrer"
      minLength={3}
      onConfirm={(reason) => update.mutateAsync({ name, ...(self ? {} : { role_id: roleId ? Number(roleId) : null }), reason })}
      onClose={onClose}
    >
      <Field label="Nom complet">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Rôle dans l’équipe PharmaConnect" hint={self ? "Vous ne pouvez pas changer votre propre rôle." : "Les pharmacies se gèrent avec le bouton « Pharmacies et rôles d’officine »."}>
        <select className="select w-full" value={roleId} onChange={(e) => setRoleId(e.target.value)} disabled={self}>
          <option value="">Aucun (pas dans l’équipe PharmaConnect)</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>
    </ReasonDialog>
  );
}

/** Pharmacies d'une personne : changer le rôle, suspendre, retirer, en ajouter une. */
function AssignmentsDialog({ admin, pharmacyRoles, pharmacies, onClose }: { admin: Admin; pharmacyRoles: Role[]; pharmacies: Pharmacy[]; onClose: () => void }) {
  const list = admin.assignments ?? [];
  const [pending, setPending] = useState<{ title: string; label: string; danger?: boolean; run: (reason: string) => Promise<unknown> } | null>(null);
  const [add, setAdd] = useState({ shop_id: "", role_id: "" });
  const update = useAction<Record<string, unknown>>("patch", (v) => `/administrators/${admin.id}/assignments/${v.id}`);
  const remove = useAction<{ id: number; reason: string }>("delete", (v) => `/administrators/${admin.id}/assignments/${v.id}?reason=${encodeURIComponent(v.reason)}`);
  const create = useAction<Record<string, unknown>>("post", `/administrators/${admin.id}/assignments`);
  const free = pharmacies.filter((p) => !list.some((m) => m.shop.id === p.id));
  const roleName = (id: string) => pharmacyRoles.find((r) => String(r.id) === id)?.name;

  return (
    <Modal title={`Pharmacies de ${admin.name}`} onClose={onClose} wide>
      {list.length === 0 ? (
        <p className="mb-4 text-sm text-muted">{admin.name} n’est rattaché à aucune pharmacie.</p>
      ) : (
        <ul className="mb-5 divide-y divide-line rounded-md border border-line">
          {list.map((m: StaffAssignment) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 font-medium">
                {m.shop.name} {!m.active && <Badge tone="red">suspendu</Badge>}
              </span>
              <select
                className="select h-9"
                value={m.role?.id ?? ""}
                aria-label={`Rôle à ${m.shop.name}`}
                onChange={(e) => {
                  const id = e.target.value;
                  setPending({ title: `Rôle à ${m.shop.name} : ${roleName(id)}`, label: "Changer le rôle", run: (reason) => update.mutateAsync({ id: m.id, role_id: Number(id), reason }) });
                }}
              >
                {pharmacyRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-ghost size-9 px-0" title={m.active ? "Suspendre" : "Réactiver"} aria-label={m.active ? "Suspendre" : "Réactiver"} onClick={() => setPending({ title: `${m.active ? "Suspendre" : "Réactiver"} l’accès à ${m.shop.name}`, label: m.active ? "Suspendre" : "Réactiver", danger: m.active, run: (reason) => update.mutateAsync({ id: m.id, active: !m.active, reason }) })}>
                <Power size={15} />
              </button>
              <button type="button" className="btn btn-ghost size-9 px-0 hover:text-red-700" title="Retirer de cette pharmacie" aria-label="Retirer de cette pharmacie" onClick={() => setPending({ title: `Retirer ${admin.name} de ${m.shop.name}`, label: "Retirer", danger: true, run: (reason) => remove.mutateAsync({ id: m.id, reason }) })}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mb-2 text-sm font-medium">Rattacher à une pharmacie</p>
      <div className="flex flex-wrap gap-2">
        <select className="select min-w-0 flex-1" value={add.shop_id} onChange={(e) => setAdd({ ...add, shop_id: e.target.value })} aria-label="Pharmacie">
          <option value="">Pharmacie…</option>
          {free.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select className="select min-w-0 flex-1" value={add.role_id} onChange={(e) => setAdd({ ...add, role_id: e.target.value })} aria-label="Rôle">
          <option value="">Rôle…</option>
          {pharmacyRoles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!add.shop_id || !add.role_id}
          onClick={() =>
            setPending({
              title: `Rattacher à ${pharmacies.find((p) => String(p.id) === add.shop_id)?.name} (${roleName(add.role_id)})`,
              label: "Rattacher",
              run: async (reason) => {
                await create.mutateAsync({ shop_id: Number(add.shop_id), role_id: Number(add.role_id), reason });
                setAdd({ shop_id: "", role_id: "" });
              },
            })
          }
        >
          <Plus size={15} /> Rattacher
        </button>
      </div>
      {pending && <ReasonDialog title={pending.title} confirmLabel={pending.label} danger={pending.danger} minLength={3} onConfirm={pending.run} onClose={() => setPending(null)} />}
    </Modal>
  );
}

/** Suppression définitive : on demande d'abord si l'on est vraiment sûr. */
function DeleteDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const [sure, setSure] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const remove = useAction<{ reason: string }>("delete", (v) => `/administrators/${admin.id}?reason=${encodeURIComponent(v.reason)}`);
  const pharmacies = admin.assignments?.length ?? 0;

  async function confirmDelete() {
    setError(null);
    try {
      await remove.mutateAsync({ reason: reason.trim() });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Modal title="Supprimer ce membre ?" onClose={onClose}>
      <div className="flex gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
        <AlertTriangle size={20} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Êtes-vous vraiment sûr de vouloir supprimer {admin.name} ?</p>
          <p className="mt-1">
            Son compte ({admin.email}) sera supprimé <strong>définitivement</strong> : il ne pourra plus se connecter
            {pharmacies > 0 && <>, et il sera retiré de {pharmacies > 1 ? `ses ${pharmacies} pharmacies` : "sa pharmacie"}</>}. Cette action est irréversible.
            Le journal d’activité garde la trace de ce qu’il a fait.
          </p>
          <p className="mt-2 text-red-800">Pour un départ temporaire, préférez « Désactiver ».</p>
        </div>
      </div>
      <div className="mt-4 space-y-4">
        <Field label="Motif de la suppression">
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. compte créé par erreur (conservé dans le journal)" />
        </Field>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-red-700" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          <span>Oui, je suis sûr de vouloir supprimer définitivement le compte de <strong>{admin.name}</strong>.</span>
        </label>
        {error && <Alert>{error}</Alert>}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Non, annuler
        </button>
        <button type="button" className="btn btn-danger" disabled={!sure || reason.trim().length < 3 || remove.isPending} onClick={confirmDelete}>
          <Trash2 size={15} /> {remove.isPending ? "Suppression…" : "Supprimer définitivement"}
        </button>
      </div>
    </Modal>
  );
}

function ToggleDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const update = useAction<Record<string, unknown>>("patch", `/administrators/${admin.id}`);
  return (
    <ReasonDialog
      title={admin.active ? `Désactiver ${admin.name}` : `Réactiver ${admin.name}`}
      description={admin.active ? "Ses sessions sont fermées immédiatement et il ne peut plus se connecter, nulle part." : "La personne pourra de nouveau se connecter au back-office."}
      confirmLabel={admin.active ? "Désactiver" : "Réactiver"}
      danger={admin.active}
      minLength={3}
      onConfirm={(reason) => update.mutateAsync({ active: !admin.active, reason })}
      onClose={onClose}
    />
  );
}

function PasswordDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const [password, setPassword] = useState(generatePassword);
  const reset = useAction<Record<string, unknown>>("post", `/administrators/${admin.id}/password`);
  return (
    <ReasonDialog
      title="Réinitialiser le mot de passe"
      description={<>Les sessions de <strong>{admin.name}</strong> seront fermées. Copiez le mot de passe provisoire avant de valider.</>}
      confirmLabel="Réinitialiser"
      minLength={3}
      onConfirm={(reason) => reset.mutateAsync({ password, reason })}
      onClose={onClose}
    >
      <Field label="Mot de passe provisoire">
        <PasswordInput value={password} onChange={setPassword} />
      </Field>
    </ReasonDialog>
  );
}

function TwoFactorResetDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const reset = useAction<Record<string, unknown>>("post", `/administrators/${admin.id}/two-factor/reset`);
  return (
    <ReasonDialog
      title="Réinitialiser la double authentification"
      description={<>À utiliser si <strong>{admin.name}</strong> a perdu son téléphone et ses codes de secours. Ses sessions seront fermées et il devra reconfigurer son application. Vérifiez son identité avant de valider.</>}
      confirmLabel="Réinitialiser"
      minLength={3}
      onConfirm={(reason) => reset.mutateAsync({ reason })}
      onClose={onClose}
    />
  );
}

function LoginsDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const { data, error, isPending } = useApi<LoginLog[]>(`/administrators/${admin.id}/logins`);
  return (
    <Modal title={`Connexions de ${admin.name}`} onClose={onClose} wide>
      {isPending ? (
        <Loading />
      ) : error || !data ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : data.length === 0 ? (
        <Empty title="Aucune connexion" />
      ) : (
        <div className="-mx-6 max-h-[60vh] overflow-y-auto">
          <Table head={["Date", "Résultat", "Adresse IP"]}>
            {data.map((l) => (
              <tr key={l.id}>
                <td className="td whitespace-nowrap text-muted">{date(l.created_at, true)}</td>
                <td className="td">{l.success ? <Badge tone="green">Réussie</Badge> : <Badge tone="red">{l.reason ?? "Échec"}</Badge>}</td>
                <td className="td font-mono text-[13px]">{l.ip ?? "—"}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
    </Modal>
  );
}
