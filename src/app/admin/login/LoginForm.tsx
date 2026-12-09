"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Logo } from "@/components/Logo";
import { Alert, Field, Loading } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/nav";

export function LoginForm() {
  const { status, user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated" && user) router.replace(homeFor(user));
  }, [status, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (status !== "guest") {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loading label="Vérification de la session…" />
      </div>
    );
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-12 lg:flex">
        <Logo light />
        <div>
          <p className="max-w-md text-[26px] leading-tight font-semibold text-white">Pilotez la plateforme PharmaConnect en toute sécurité.</p>
          <p className="mt-4 max-w-md text-slate-400">Pharmacies, utilisateurs, catalogue, commandes et réservations. Chaque action sensible est justifiée et tracée.</p>
        </div>
        <p className="text-xs text-slate-500">Accès réservé à l’équipe MUZAYA.</p>
      </div>

      <div className="grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Connexion</h1>
            <p className="mt-1 text-sm text-muted">Back-office administrateur</p>
          </div>
          <Field label="Adresse e-mail">
            <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Field label="Mot de passe">
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn btn-primary h-10 w-full" disabled={busy}>
            <Lock size={16} /> {busy ? "Connexion…" : "Se connecter"}
          </button>
          <p className="text-xs text-muted">Après plusieurs essais infructueux, la connexion est bloquée pendant 15 minutes. Les tentatives sont enregistrées.</p>
        </form>
      </div>
    </div>
  );
}
