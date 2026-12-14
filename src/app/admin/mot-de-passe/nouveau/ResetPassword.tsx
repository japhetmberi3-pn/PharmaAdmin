"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { AuthFrame } from "@/components/AuthFrame";
import { PasswordInput } from "@/components/PasswordInput";
import { Alert, Field } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";

const noop = () => () => {};
const readLink = () => window.location.search;

export function ResetPassword() {
  // Le lien de l'e-mail porte le jeton et l'adresse (lus côté navigateur uniquement).
  const search = useSyncExternalStore(noop, readLink, () => "");
  const params = new URLSearchParams(search);
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [f, setF] = useState({ password: "", password_confirmation: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      const { data } = await api.post<{ message: string }>("/reset-password", { email, token, ...f });
      setDone(data.message);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const broken = search !== "" && (token.length !== 64 || !email);

  return (
    <AuthFrame>
      {done ? (
        <div className="space-y-4">
          <span className="grid size-11 place-items-center rounded-lg bg-brand-soft text-brand">
            <CheckCircle2 size={22} />
          </span>
          <h1 className="text-xl font-semibold">Mot de passe modifié</h1>
          <p className="text-sm text-muted">{done} Vos anciennes sessions ont été fermées.</p>
          <Link href="/admin/login" className="btn btn-primary h-10 w-full">
            Se connecter
          </Link>
        </div>
      ) : broken ? (
        <div className="space-y-4">
          <h1 className="text-xl font-semibold">Lien incomplet</h1>
          <Alert>Ce lien est incomplet ou abîmé. Ouvrez-le directement depuis l’e-mail, ou refaites une demande.</Alert>
          <Link href="/admin/mot-de-passe/oublie" className="btn h-10 w-full">
            Refaire une demande
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div>
            <h1 className="text-xl font-semibold">Nouveau mot de passe</h1>
            <p className="mt-1 text-sm text-muted">
              Compte : <span className="font-medium text-ink">{email || "…"}</span>
            </p>
          </div>
          <Field label="Nouveau mot de passe" error={errors.password} hint="10 caractères minimum, avec des lettres et des chiffres.">
            <PasswordInput className="input" autoComplete="new-password" minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required autoFocus />
          </Field>
          <Field label="Confirmation">
            <PasswordInput className="input" autoComplete="new-password" value={f.password_confirmation} onChange={(e) => setF({ ...f, password_confirmation: e.target.value })} required />
          </Field>
          {error && <Alert>{error}</Alert>}
          {errors.token && (
            <Link href="/admin/mot-de-passe/oublie" className="text-xs font-medium text-brand hover:underline">
              Refaire une demande de lien
            </Link>
          )}
          <button type="submit" className="btn btn-primary h-10 w-full" disabled={busy}>
            <KeyRound size={16} /> {busy ? "Enregistrement…" : "Enregistrer le mot de passe"}
          </button>
          <Link href="/admin/login" className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft size={13} /> Retour à la connexion
          </Link>
        </form>
      )}
    </AuthFrame>
  );
}
