"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MailCheck, Send } from "lucide-react";
import { AuthFrame } from "@/components/AuthFrame";
import { Alert, Field } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ message: string }>("/forgot-password", { email });
      setSent(data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      {sent ? (
        <div className="space-y-4">
          <span className="grid size-11 place-items-center rounded-lg bg-brand-soft text-brand">
            <MailCheck size={22} />
          </span>
          <h1 className="text-xl font-semibold">Vérifiez votre boîte mail</h1>
          <p className="text-sm text-muted">{sent}</p>
          <p className="text-xs text-muted">Pensez à regarder dans les courriers indésirables. Rien reçu ? Votre administrateur peut aussi vous donner un mot de passe provisoire.</p>
          <Link href="/admin/login" className="btn h-10 w-full">
            <ArrowLeft size={16} /> Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div>
            <h1 className="text-xl font-semibold">Mot de passe oublié</h1>
            <p className="mt-1 text-sm text-muted">Indiquez l’adresse e-mail de votre compte du back-office : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          </div>
          <Field label="Adresse e-mail">
            <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn btn-primary h-10 w-full" disabled={busy}>
            <Send size={16} /> {busy ? "Envoi…" : "Recevoir le lien"}
          </button>
          <Link href="/admin/login" className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft size={13} /> Retour à la connexion
          </Link>
        </form>
      )}
    </AuthFrame>
  );
}
