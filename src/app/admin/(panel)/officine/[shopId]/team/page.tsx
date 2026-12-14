"use client";

import { useState } from "react";
import { KeyRound, Power, UserPlus, Wand2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal, PageHeader, Table } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { ago, date } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import { officineApi, useShopId } from "@/lib/officine";
import { generatePassword } from "@/lib/password";
import type { TeamMember } from "@/lib/types";
import { PasswordInput } from "@/components/PasswordInput";

type Data = { members: TeamMember[]; can_register?: boolean; roles: { id: number; slug: string; name: string; description: string | null }[] };

/** Équipe de l'officine (§3.3, §4) : comptes, rôles internes, désactivation, mot de passe provisoire. */
export default function OfficineTeam() {
  const shopId = useShopId();
  const { user } = useAuth();
  const { data, error, isPending } = useApi<Data>(officineApi(shopId, "/team"));
  const [adding, setAdding] = useState(false);
  const [toggle, setToggle] = useState<TeamMember | null>(null);
  const [reset, setReset] = useState<TeamMember | null>(null);
  const [roleChange, setRoleChange] = useState<{ m: TeamMember; role_id: number } | null>(null);
  const update = useAction<Record<string, unknown>>("patch", (v) => officineApi(shopId, `/team/${v.id}`));
  const roles = (data?.roles ?? []).filter((r) => user?.platform || r.slug !== "titulaire");

  return (
    <>
      <PageHeader
        title="Équipe de l’officine"
        subtitle="Chaque employé n’accède qu’aux modules de son rôle, et uniquement pour cette pharmacie."
        actions={
          data?.can_register && (
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              <UserPlus size={16} /> Ajouter un employé
            </button>
          )
        }
      />
      {data && !data.can_register && (
        <div className="mb-4">
          <Alert tone="info">Les comptes et les rôles sont enregistrés par l’administration PharmaConnect. Pour ajouter une personne ou changer son rôle, faites une demande dans « Assistance PharmaConnect ». Vous pouvez suspendre ou réactiver un employé, et lui donner un nouveau mot de passe.</Alert>
        </div>
      )}
      <Card padded={false}>
        {isPending ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5">
            <Alert>{errorMessage(error)}</Alert>
          </div>
        ) : data.members.length === 0 ? (
          <Empty title="Aucun employé" />
        ) : (
          <Table head={["Nom", "Rôle", "Statut", "Dernière connexion", "Depuis", ""]}>
            {data.members.map((m) => {
              const self = m.staff_id === user?.id;
              const locked = self || (m.role.slug === "titulaire" && !user?.platform);
              return (
                <tr key={m.id}>
                  <td className="td">
                    <span className="font-medium">{m.name}</span> {self && <Badge tone="lime">vous</Badge>}
                    <p className="text-xs text-muted">{m.email}</p>
                  </td>
                  <td className="td">
                    {locked || !data.can_register ? (
                      m.role.name
                    ) : (
                      <select className="select h-9" value={m.role.id} onChange={(e) => setRoleChange({ m, role_id: Number(e.target.value) })} aria-label={`Rôle de ${m.name}`}>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="td">{m.active ? <Badge tone="green">Actif</Badge> : <Badge tone="red">Désactivé</Badge>}</td>
                  <td className="td whitespace-nowrap text-muted">{ago(m.last_login_at)}</td>
                  <td className="td whitespace-nowrap text-muted">{date(m.since)}</td>
                  <td className="td">
                    {!locked && (
                      <div className="flex justify-end gap-1">
                        <button type="button" className="btn btn-ghost size-9 px-0" title="Nouveau mot de passe" aria-label="Nouveau mot de passe" onClick={() => setReset(m)}>
                          <KeyRound size={16} />
                        </button>
                        <button type="button" className={`btn btn-ghost size-9 px-0 ${m.active ? "hover:text-red-700" : ""}`} title={m.active ? "Désactiver" : "Réactiver"} aria-label={m.active ? "Désactiver" : "Réactiver"} onClick={() => setToggle(m)}>
                          <Power size={16} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {data && (
        <Card title="Rôles de l’officine" className="mt-4">
          <ul className="grid gap-3 text-sm sm:grid-cols-2">
            {data.roles.map((r) => (
              <li key={r.id}>
                <span className="font-medium">{r.name}</span>
                <span className="block text-muted">{r.description}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {adding && <AddMember shopId={shopId} roles={roles} onClose={() => setAdding(false)} />}
      {toggle && (
        <ReasonDialog
          title={toggle.active ? `Désactiver ${toggle.name}` : `Réactiver ${toggle.name}`}
          description={toggle.active ? "La personne n’aura plus accès à cette officine." : "La personne retrouve l’accès à cette officine."}
          confirmLabel={toggle.active ? "Désactiver" : "Réactiver"}
          danger={toggle.active}
          minLength={3}
          onConfirm={(reason) => update.mutateAsync({ id: toggle.id, active: !toggle.active, reason })}
          onClose={() => setToggle(null)}
        />
      )}
      {roleChange && (
        <ReasonDialog
          title={`Changer le rôle de ${roleChange.m.name}`}
          description={`Nouveau rôle : ${data?.roles.find((r) => r.id === roleChange.role_id)?.name}.`}
          confirmLabel="Changer le rôle"
          minLength={3}
          onConfirm={(reason) => update.mutateAsync({ id: roleChange.m.id, role_id: roleChange.role_id, reason })}
          onClose={() => setRoleChange(null)}
        />
      )}
      {reset && <ResetPassword shopId={shopId} member={reset} onClose={() => setReset(null)} />}
    </>
  );
}

function AddMember({ shopId, roles, onClose }: { shopId: number; roles: Data["roles"]; onClose: () => void }) {
  const [f, setF] = useState({ name: "", email: "", role_id: "", password: generatePassword() });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const add = useAction<Record<string, unknown>>("post", officineApi(shopId, "/team"));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await add.mutateAsync({ ...f, role_id: Number(f.role_id) });
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title="Ajouter un employé" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom complet" error={errors.name}>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        </Field>
        <Field label="Adresse e-mail" error={errors.email} hint="Si la personne a déjà un compte (autre pharmacie), il sera simplement rattaché.">
          <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
        <Field label="Rôle" error={errors.role_id}>
          <select className="select w-full" value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })} required>
            <option value="">Choisir…</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Mot de passe provisoire" error={errors.password} hint="À transmettre par un canal sûr ; ignoré pour un compte existant.">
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
          <button type="submit" className="btn btn-primary" disabled={add.isPending}>
            Ajouter
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ shopId, member, onClose }: { shopId: number; member: TeamMember; onClose: () => void }) {
  const [password, setPassword] = useState(generatePassword);
  const act = useAction<Record<string, unknown>>("post", officineApi(shopId, `/team/${member.id}/password`));
  return (
    <ReasonDialog title={`Nouveau mot de passe pour ${member.name}`} description="Ses sessions ouvertes seront fermées. Copiez le mot de passe avant de valider." confirmLabel="Réinitialiser" minLength={3} onConfirm={(reason) => act.mutateAsync({ password, reason })} onClose={onClose}>
      <Field label="Mot de passe provisoire">
        <PasswordInput className="input font-mono" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
      </Field>
    </ReasonDialog>
  );
}
