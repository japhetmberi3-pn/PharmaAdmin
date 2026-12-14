"use client";

import { useState } from "react";
import { Copy, RefreshCw, UserMinus, UserPlus } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Empty, Field, Loading, Modal } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";
import { generatePassword } from "@/lib/password";
import type { Paginated, Pharmacy, Role } from "@/lib/types";

export type RoleMember = {
  id: number;
  staff_id: number;
  name: string | null;
  email: string | null;
  active: boolean;
  last_login_at: string | null;
  pharmacy: { id: number; name: string } | null;
};

/** « Personnes qui ont ce rôle » : qui le détient, l'attribuer à quelqu'un, le lui retirer. */
export function RoleMembers({ role, canManage }: { role: Role; canManage: boolean }) {
  const { data, error, isPending } = useApi<{ members: RoleMember[] }>(`/roles/${role.id}/members`);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<RoleMember | null>(null);
  const remove = useAction<{ id: number; reason: string }>("delete", (v) => `/roles/${role.id}/members/${v.id}?reason=${encodeURIComponent(v.reason)}`);
  const pharmacy = role.scope === "pharmacy";
  const members = data?.members ?? [];

  return (
    <Card
      title={`Personnes qui ont ce rôle (${members.length})`}
      actions={
        canManage && (
          <button type="button" className="btn btn-primary h-9" onClick={() => setAdding(true)}>
            <UserPlus size={15} /> Attribuer ce rôle
          </button>
        )
      }
    >
      <p className="-mt-2 mb-4 text-sm text-muted">
        {pharmacy
          ? "Chaque personne reçoit ce rôle pour une pharmacie précise. Elle ne voit que les modules cochés ci-dessous, et seulement pour cette pharmacie."
          : "Chaque personne de l’équipe a un seul rôle : en lui attribuant celui-ci, elle quitte son ancien rôle et ne voit plus que les modules cochés ci-dessous."}
      </p>
      {isPending ? (
        <Loading />
      ) : error ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : members.length === 0 ? (
        <Empty title="Personne n’a encore ce rôle">{canManage ? "Cliquez sur « Attribuer ce rôle » pour le donner à quelqu’un." : null}</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand">{(m.name ?? "?").slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {m.name} {!m.active && <Badge tone="red">désactivé</Badge>}
                </span>
                <span className="block truncate text-xs text-muted">
                  {m.email}
                  {m.pharmacy && <> · {m.pharmacy.name}</>}
                  {" · "}
                  {m.last_login_at ? `dernière connexion ${new Date(m.last_login_at).toLocaleDateString("fr-FR")}` : "jamais connecté"}
                </span>
              </span>
              {canManage && (
                <button type="button" className="btn btn-ghost h-8 text-red-700" onClick={() => setRemoving(m)}>
                  <UserMinus size={14} /> Retirer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && <AssignRole role={role} onClose={() => setAdding(false)} />}
      {removing && (
        <ReasonDialog
          title={`Retirer le rôle « ${role.name} »`}
          description={
            pharmacy
              ? `${removing.name} n’aura plus accès à ${removing.pharmacy?.name ?? "cette pharmacie"} dans le back-office.`
              : `${removing.name} n’aura plus de rôle : il ne verra plus aucun module de l’équipe PharmaConnect et sera déconnecté.`
          }
          confirmLabel="Retirer le rôle"
          danger
          minLength={3}
          onConfirm={(reason) => remove.mutateAsync({ id: removing.id, reason })}
          onClose={() => setRemoving(null)}
        />
      )}
    </Card>
  );
}

function AssignRole({ role, onClose }: { role: Role; onClose: () => void }) {
  const pharmacy = role.scope === "pharmacy";
  const shops = useApi<Paginated<Pharmacy>>(pharmacy ? "/pharmacies" : null, { per_page: 100, account: "active" });
  const assign = useAction<Record<string, unknown>>("post", `/roles/${role.id}/members`);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState(() => generatePassword());
  const [shopId, setShopId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<string | null>(null);
  const errs = fieldErrors(error);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await assign.mutateAsync({ email, name: name || null, password: name ? password : null, shop_id: pharmacy ? Number(shopId) || null : undefined, reason });
      // Nouveau compte : on garde le mot de passe affiché pour le transmettre.
      if (String(r?.message ?? "").includes("Compte créé")) setDone(password);
      else onClose();
    } catch (err) {
      setError(err);
    }
  }

  if (done) {
    return (
      <Modal title="Compte créé" onClose={onClose}>
        <Alert tone="success">Transmettez ces identifiants à la personne par un canal sûr (en main propre, WhatsApp). Ils ne seront plus affichés.</Alert>
        <dl className="mt-4 space-y-2 rounded-md border border-line p-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">E-mail</dt><dd className="font-medium">{email}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Mot de passe provisoire</dt><dd className="font-mono font-medium">{done}</dd></div>
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(`E-mail : ${email}\nMot de passe : ${done}`)}>
            <Copy size={15} /> Copier
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>Terminé</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`Attribuer le rôle « ${role.name} »`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="E-mail de la personne" error={errs.email} hint="Si elle a déjà un compte du back-office, il suffit de son e-mail.">
          <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        {pharmacy && (
          <Field label="Pharmacie" error={errs.shop_id}>
            <select className="input" required value={shopId} onChange={(e) => setShopId(e.target.value)}>
              <option value="">Choisir la pharmacie…</option>
              {shops.data?.data.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        )}
        <fieldset className="space-y-4 rounded-md border border-line p-4">
          <legend className="px-1 text-xs text-muted">Nouvelle personne seulement</legend>
          <Field label="Nom complet" error={errs.name}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Laisser vide si le compte existe déjà" />
          </Field>
          {name && (
            <Field label="Mot de passe provisoire" error={errs.password} hint="Elle pourra le changer dans « Mon compte ».">
              <div className="flex gap-2">
                <PasswordInput className="input flex-1" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="btn btn-ghost" title="Générer un autre mot de passe" onClick={() => setPassword(generatePassword())}>
                  <RefreshCw size={15} />
                </button>
              </div>
            </Field>
          )}
        </fieldset>
        <Field label="Motif" error={errs.reason}>
          <input className="input" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. arrivée au pôle finance (conservé dans le journal)" />
        </Field>
        {error && !Object.keys(errs).length ? <Alert>{errorMessage(error)}</Alert> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={assign.isPending}>
            {assign.isPending ? "Attribution…" : "Attribuer le rôle"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
