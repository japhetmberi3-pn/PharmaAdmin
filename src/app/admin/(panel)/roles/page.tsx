"use client";

import { useState } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RoleMembers } from "@/components/RoleMembers";
import { Alert, Badge, Card, Field, Loading, Modal, PageHeader, Tabs } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAction, useApi } from "@/lib/hooks";
import type { PermissionDef, Role } from "@/lib/types";

type Data = { roles: Role[]; permissions: Record<string, PermissionDef[]>; pharmacy_permissions: Record<string, PermissionDef[]> };
type Scope = "platform" | "pharmacy";

export default function RolesPage() {
  const { can } = useAuth();
  const { data, error, isPending } = useApi<Data>("/roles");
  const [selected, setSelected] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [scope, setScope] = useState<Scope>("platform");

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;

  const roles = data.roles.filter((r) => r.scope === scope);
  const groups = scope === "pharmacy" ? data.pharmacy_permissions : data.permissions;
  const role = roles.find((r) => r.id === selected) ?? roles[0];
  const editable = can("roles.manage");

  return (
    <>
      <PageHeader
        title="Rôles et permissions"
        subtitle={scope === "platform" ? "Rôles de l’équipe MUZAYA : visibilité sur toute la plateforme selon les permissions. Le super administrateur a toujours toutes les permissions." : "Rôles des équipes d’officine : attribués pour une pharmacie précise, ils ne donnent accès qu’aux données de cette pharmacie."}
        actions={
          editable && (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              <Plus size={16} /> Nouveau rôle
            </button>
          )
        }
      />
      <Tabs<Scope>
        value={scope}
        onChange={(v) => {
          setScope(v);
          setSelected(null);
        }}
        tabs={[["platform", "Équipe MUZAYA"], ["pharmacy", "Officines"]]}
      />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card padded={false}>
          <ul className="p-2">
            {roles.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setSelected(r.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${r.id === role?.id ? "bg-brand text-white" : "hover:bg-paper"}`}
                >
                  <span>
                    <span className="block font-medium">{r.name}</span>
                    <span className={`text-xs ${r.id === role?.id ? "text-white/60" : "text-muted"}`}>
                      {r.staff_count} {r.scope === "pharmacy" ? "affectation" : "membre"}{r.staff_count > 1 ? "s" : ""} · {r.permissions.length} permission{r.permissions.length > 1 ? "s" : ""}
                    </span>
                  </span>
                  {r.is_system && <Lock size={14} className="shrink-0 opacity-50" aria-label="Rôle prévu par le cahier des charges" />}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {role && (
          <div className="min-w-0 space-y-4">
            <RoleMembers key={`m${role.id}`} role={role} canManage={can("admins.manage")} />
            <RoleEditor key={role.id + role.permissions.join()} role={role} groups={groups} editable={editable} />
          </div>
        )}
      </div>
      {creating && <CreateRole scope={scope} groups={groups} onClose={() => setCreating(false)} />}
    </>
  );
}

function PermissionGrid({ groups, value, onChange, disabled }: { groups: Record<string, PermissionDef[]>; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((s) => s !== slug) : [...value, slug]);
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {Object.entries(groups).map(([group, perms]) => (
        <fieldset key={group}>
          <legend className="eyebrow mb-2">{group}</legend>
          <div className="space-y-1.5">
            {perms.map((p) => (
              <label key={p.slug} className={`flex items-start gap-2.5 text-sm ${disabled ? "opacity-70" : "cursor-pointer"}`}>
                <input type="checkbox" className="mt-0.5 size-4 accent-brand" checked={value.includes(p.slug)} onChange={() => toggle(p.slug)} disabled={disabled} />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function RoleEditor({ role, groups, editable }: { role: Role; groups: Record<string, PermissionDef[]>; editable: boolean }) {
  const [perms, setPerms] = useState(role.permissions);
  const [error, setError] = useState<string | null>(null);
  const save = useAction<{ permissions: string[] }>("patch", `/roles/${role.id}`);
  const remove = useAction<void>("delete", `/roles/${role.id}`);
  const locked = role.slug === "super_admin" || role.slug === "titulaire";
  const dirty = perms.slice().sort().join() !== role.permissions.slice().sort().join();

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          {role.name} {role.is_system && <Badge>rôle prévu</Badge>}
        </span>
      }
      actions={
        editable &&
        !role.is_system && (
          <button type="button" className="btn btn-danger h-9" onClick={() => confirm(`Supprimer le rôle « ${role.name} » ?`) && run(() => remove.mutateAsync())}>
            <Trash2 size={15} /> Supprimer
          </button>
        )
      }
    >
      {role.description && <p className="-mt-2 mb-5 text-sm text-muted">{role.description}</p>}
      {locked && (
        <div className="mb-5">
          <Alert tone="info">{role.slug === "titulaire" ? "Le pharmacien titulaire dirige sa pharmacie : il a toujours toutes les permissions de son officine (et seulement de la sienne). Elles ne peuvent pas être retirées." : "Le super administrateur a toujours toutes les permissions sur tout le système ; elles ne peuvent pas être retirées."}</Alert>
        </div>
      )}
      <PermissionGrid groups={groups} value={perms} onChange={setPerms} disabled={!editable || locked} />
      {error && (
        <div className="mt-5">
          <Alert>{error}</Alert>
        </div>
      )}
      {editable && !locked && (
        <div className="mt-6 flex justify-end gap-2 border-t border-line pt-5">
          <button type="button" className="btn btn-ghost" disabled={!dirty} onClick={() => setPerms(role.permissions)}>
            Annuler les changements
          </button>
          <button type="button" className="btn btn-primary" disabled={!dirty || save.isPending} onClick={() => run(() => save.mutateAsync({ permissions: perms }))}>
            {save.isPending ? "Enregistrement…" : "Enregistrer les permissions"}
          </button>
        </div>
      )}
    </Card>
  );
}

function CreateRole({ scope, groups, onClose }: { scope: Scope; groups: Record<string, PermissionDef[]>; onClose: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const create = useAction<Record<string, unknown>>("post", "/roles");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({ name, description: description || null, scope, permissions: perms });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={scope === "pharmacy" ? "Nouveau rôle d’officine" : "Nouveau rôle MUZAYA"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom du rôle">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Description">
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
        <PermissionGrid groups={groups} value={perms} onChange={setPerms} />
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>
            Créer le rôle
          </button>
        </div>
      </form>
    </Modal>
  );
}
