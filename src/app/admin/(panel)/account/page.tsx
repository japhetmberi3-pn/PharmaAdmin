"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Badge, Card, Dl, Field, PageHeader } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { date } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import { PasswordInput } from "@/components/PasswordInput";
import { TwoFactorCard } from "@/components/TwoFactorCard";

export default function AccountPage() {
  const { user } = useAuth();
  const [f, setF] = useState({ current_password: "", password: "", password_confirmation: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const change = useAction<typeof f>("post", "/me/password");

  if (!user) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await change.mutateAsync(f);
      setF({ current_password: "", password: "", password_confirmation: "" });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader title="Mon compte" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profil">
          <Dl
            rows={[
              ["Nom", user.name],
              ["E-mail", user.email],
              ["Rôle", user.role?.name ?? (user.pharmacies.map((p) => `${p.role.name} · ${p.name}`).join(", ") || "—")],
              ["Connexion précédente", date(user.last_login_at, true)],
              [
                "Permissions",
                <span key="p" className="flex flex-wrap gap-1">
                  {user.permissions.map((p) => (
                    <Badge key={p}>{p}</Badge>
                  ))}
                </span>,
              ],
            ]}
          />
        </Card>
        <Card title="Changer mon mot de passe">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Mot de passe actuel" error={errors.current_password}>
              <PasswordInput className="input" autoComplete="current-password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} required />
            </Field>
            <Field label="Nouveau mot de passe" error={errors.password} hint="10 caractères minimum, avec des lettres et des chiffres.">
              <PasswordInput className="input" autoComplete="new-password" minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
            </Field>
            <Field label="Confirmation">
              <PasswordInput className="input" autoComplete="new-password" value={f.password_confirmation} onChange={(e) => setF({ ...f, password_confirmation: e.target.value })} required />
            </Field>
            {error && <Alert>{error}</Alert>}
            <p className="text-xs text-muted">Vos autres sessions ouvertes seront fermées.</p>
            <button type="submit" className="btn btn-primary" disabled={change.isPending}>
              {change.isPending ? "Enregistrement…" : "Changer le mot de passe"}
            </button>
          </form>
        </Card>
        <div className="lg:col-span-2" id="securite">
          <TwoFactorCard />
        </div>
      </div>
    </>
  );
}
