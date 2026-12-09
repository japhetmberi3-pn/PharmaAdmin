"use client";

import { useState } from "react";
import { Copy, History as HistoryIcon, KeyRound, Pencil, Power, UserPlus, Wand2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Table } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { ago, date } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { generatePassword } from "@/lib/password";
import type { Admin, LoginLog, PermissionDef, Role } from "@/lib/types";

type Dialog = { kind: "create" } | { kind: "edit" | "toggle" | "password" | "logins"; admin: Admin } | null;

export default function AdministratorsPage() {
  const { user } = useAuth();
  const admins = useApi<Admin[]>("/administrators");
  const roles = useApi<{ roles: Role[]; permissions: Record<string, PermissionDef[]> }>("/roles");
  const [dialog, setDialog] = useState<Dialog>(null);

  return (
    <>
      <PageHeader
        title="Administrateurs"
        subtitle="Comptes de l’équipe MUZAYA ayant accès au back-office."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "create" })}>
            <UserPlus size={16} /> Nouvel administrateur
          </button>
        }
      />

      <Card padded={false}>
        {admins.isPending ? (
          <Loading />
        ) : admins.error || !admins.data ? (
          <div className="p-5">
            <Alert>{errorMessage(admins.error)}</Alert>
          </div>
        ) : admins.data.length === 0 ? (
          <Empty title="Aucun administrateur" />
        ) : (
          <Table head={["Nom", "Rôle", "Statut", "Dernière connexion", "Créé le", ""]}>
            {admins.data.map((a) => (
              <tr key={a.id}>
                <td className="td">
                  <span className="font-medium">{a.name}</span> {a.id === user?.id && <Badge tone="lime">vous</Badge>}
                  <p className="text-xs text-muted">{a.email}</p>
                </td>
                <td className="td">{a.role?.name ?? "—"}</td>
                <td className="td">
                  {a.active ? <Badge tone="green">Actif</Badge> : <Badge tone="red">Désactivé</Badge>}
                  {!a.active && a.deactivation_reason && <p className="mt-1 max-w-[220px] text-xs text-muted">{a.deactivation_reason}</p>}
                </td>
                <td className="td whitespace-nowrap text-muted">
                  {ago(a.last_login_at)}
                  {a.last_login_ip && <p className="font-mono text-xs">{a.last_login_ip}</p>}
                </td>
                <td className="td whitespace-nowrap text-muted">{date(a.created_at)}</td>
                <td className="td">
                  <div className="flex justify-end gap-1">
                    <IconButton label="Modifier" onClick={() => setDialog({ kind: "edit", admin: a })} icon={Pencil} />
                    <IconButton label="Historique des connexions" onClick={() => setDialog({ kind: "logins", admin: a })} icon={HistoryIcon} />
                    {a.id !== user?.id && (
                      <>
                        <IconButton label="Réinitialiser le mot de passe" onClick={() => setDialog({ kind: "password", admin: a })} icon={KeyRound} />
                        <IconButton label={a.active ? "Désactiver" : "Réactiver"} onClick={() => setDialog({ kind: "toggle", admin: a })} icon={Power} danger={a.active} />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {dialog?.kind === "create" && <CreateDialog roles={roles.data?.roles ?? []} onClose={() => setDialog(null)} />}
      {dialog?.kind === "edit" && <EditDialog admin={dialog.admin} self={dialog.admin.id === user?.id} roles={roles.data?.roles ?? []} onClose={() => setDialog(null)} />}
      {dialog?.kind === "toggle" && <ToggleDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "password" && <PasswordDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
      {dialog?.kind === "logins" && <LoginsDialog admin={dialog.admin} onClose={() => setDialog(null)} />}
    </>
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

function CreateDialog({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const [f, setF] = useState({ name: "", email: "", role_id: "", password: generatePassword() });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const create = useAction<Record<string, unknown>>("post", "/administrators");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await create.mutateAsync({ ...f, role_id: Number(f.role_id) });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Nouvel administrateur" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom complet" error={errors.name}>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </Field>
        <Field label="Adresse e-mail" error={errors.email}>
          <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
        <Field label="Rôle" error={errors.role_id}>
          <select className="select w-full" value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })} required>
            <option value="">Choisir un rôle…</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Mot de passe provisoire" error={errors.password} hint="10 caractères minimum, lettres et chiffres. Transmettez-le par un canal sûr.">
          <PasswordInput value={f.password} onChange={(password) => setF({ ...f, password })} />
        </Field>
        {error && <Alert>{error}</Alert>}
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
      onConfirm={(reason) => update.mutateAsync({ name, ...(self ? {} : { role_id: Number(roleId) }), reason })}
      onClose={onClose}
    >
      <Field label="Nom complet">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Rôle" hint={self ? "Vous ne pouvez pas changer votre propre rôle." : undefined}>
        <select className="select w-full" value={roleId} onChange={(e) => setRoleId(e.target.value)} disabled={self}>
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

function ToggleDialog({ admin, onClose }: { admin: Admin; onClose: () => void }) {
  const update = useAction<Record<string, unknown>>("patch", `/administrators/${admin.id}`);
  return (
    <ReasonDialog
      title={admin.active ? `Désactiver ${admin.name}` : `Réactiver ${admin.name}`}
      description={admin.active ? "Ses sessions sont fermées immédiatement et il ne peut plus se connecter." : "La personne pourra de nouveau se connecter au back-office."}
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
