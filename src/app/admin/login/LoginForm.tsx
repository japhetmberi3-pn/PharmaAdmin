"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Logo } from "@/components/Logo";
import { Alert, Field, Loading } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { homeFor } from "@/lib/nav";
import { PasswordInput } from "@/components/PasswordInput";

export function LoginForm() {
  const { status, user, login, verifyTwoFactor } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Double authentification : défi reçu après le mot de passe.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);

  useEffect(() => {
    if (status === "authenticated" && user) router.replace(homeFor(user));
  }, [status, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await login(email, password);
      if (r.challenge) {
        setChallenge(r.challenge);
        setPassword("");
        setBusy(false);
      }
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      await verifyTwoFactor(challenge, code);
    } catch (err) {
      const expired = (err as { response?: { data?: { expired?: boolean } } }).response?.data?.expired;
      setError(errorMessage(err));
      setCode("");
      if (expired) setChallenge(null);
      setBusy(false);
    }
  };

  const back = () => {
    setChallenge(null);
    setCode("");
    setUseRecovery(false);
    setError(null);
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
        <p className="text-xs text-slate-500">Accès réservé à l’équipe PharmaConnect.</p>
      </div>

      <div className="grid place-items-center p-6">
        {challenge ? (
          <form onSubmit={submitCode} className="w-full max-w-sm space-y-5">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div>
              <span className="mb-3 grid size-11 place-items-center rounded-lg bg-brand-soft text-brand">
                <ShieldCheck size={22} />
              </span>
              <h1 className="text-xl font-semibold">Vérification en deux étapes</h1>
              <p className="mt-1 text-sm text-muted">
                {useRecovery ? "Saisissez l’un de vos codes de secours (chaque code ne sert qu’une fois)." : "Ouvrez votre application d’authentification et saisissez le code à 6 chiffres affiché pour PharmaConnect."}
              </p>
            </div>
            <Field label={useRecovery ? "Code de secours" : "Code de vérification"}>
              {useRecovery ? (
                <input className="input font-mono" autoComplete="one-time-code" placeholder="xxxxx-xxxxx" value={code} onChange={(e) => setCode(e.target.value)} required autoFocus maxLength={20} />
              ) : (
                <input
                  className="input text-center font-mono text-lg tracking-[0.4em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9 ]{6,7}"
                  placeholder="000000"
                  maxLength={7}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, ""))}
                  required
                  autoFocus
                />
              )}
            </Field>
            {error && <Alert>{error}</Alert>}
            <button type="submit" className="btn btn-primary h-10 w-full" disabled={busy}>
              <ShieldCheck size={16} /> {busy ? "Vérification…" : "Valider"}
            </button>
            <div className="flex items-center justify-between text-xs">
              <button type="button" className="inline-flex items-center gap-1 text-muted hover:text-ink" onClick={back}>
                <ArrowLeft size={13} /> Retour
              </button>
              <button type="button" className="font-medium text-brand hover:underline" onClick={() => { setUseRecovery((v) => !v); setCode(""); setError(null); }}>
                {useRecovery ? "Utiliser l’application" : "Téléphone indisponible ? Code de secours"}
              </button>
            </div>
            <p className="text-xs text-muted">Plus de téléphone ni de code de secours ? Un super administrateur peut réinitialiser votre double authentification.</p>
          </form>
        ) : (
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
            <PasswordInput className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <div className="-mt-3 text-right">
            <Link href="/admin/mot-de-passe/oublie" className="text-xs font-medium text-brand hover:underline">
              Mot de passe oublié ?
            </Link>
          </div>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn btn-primary h-10 w-full" disabled={busy}>
            <Lock size={16} /> {busy ? "Connexion…" : "Se connecter"}
          </button>
          <p className="text-xs text-muted">Après plusieurs essais infructueux, la connexion est bloquée pendant 15 minutes. Les tentatives sont enregistrées.</p>
        </form>
        )}
      </div>
    </div>
  );
}
