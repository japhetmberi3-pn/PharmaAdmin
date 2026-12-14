"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Copy, Download, ShieldCheck, ShieldOff } from "lucide-react";
import { PasswordInput } from "./PasswordInput";
import { Alert, Badge, Card, Field, Modal } from "./ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { date } from "@/lib/format";

type Status = { enabled: boolean; required: boolean; confirmed_at: string | null; recovery_codes_left: number };
type Step = null | "password" | "scan" | "codes" | "disable" | "renew";

/** Mon compte → Sécurité : application d'authentification (QR code) et codes de secours. */
export function TwoFactorCard() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["two-factor"], queryFn: () => api.get<Status>("/me/two-factor").then((r) => r.data) });
  const [step, setStep] = useState<Step>(null);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!setup) return;
    let alive = true;
    QRCode.toDataURL(setup.uri, { margin: 1, width: 220, errorCorrectionLevel: "M" }).then((url) => alive && setQr(url));
    return () => {
      alive = false;
    };
  }, [setup]);

  const reset = () => {
    setStep(null);
    setPassword("");
    setCode("");
    setSetup(null);
    setQr(null);
    setError(null);
    setErrors({});
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      await fn();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["two-factor"] }), qc.invalidateQueries({ queryKey: ["me"] })]);

  const start = () =>
    run(async () => {
      const { data } = await api.post<{ secret: string; uri: string }>("/me/two-factor/setup", { password });
      setSetup(data);
      setPassword("");
      setStep("scan");
    });

  const confirm = () =>
    run(async () => {
      const { data } = await api.post<{ recovery_codes: string[] }>("/me/two-factor/confirm", { code });
      setCodes(data.recovery_codes);
      setCode("");
      setStep("codes");
      await refresh();
    });

  const disable = () =>
    run(async () => {
      await api.delete("/me/two-factor", { data: { password, code } });
      reset();
      await refresh();
    });

  const renew = () =>
    run(async () => {
      const { data } = await api.post<{ recovery_codes: string[] }>("/me/two-factor/recovery-codes", { password });
      setCodes(data.recovery_codes);
      setPassword("");
      setStep("codes");
      await refresh();
    });

  const s = status.data;
  const codesText = codes.join("\n");

  return (
    <Card title="Double authentification">
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${s?.enabled ? "bg-brand-soft text-brand" : "bg-chip text-muted"}`}>
          {s?.enabled ? <ShieldCheck size={20} /> : <ShieldOff size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{s?.enabled ? "Activée" : "Désactivée"}</span>
            {s?.required && <Badge tone="amber">Obligatoire pour votre compte</Badge>}
          </div>
          <p className="mt-1 text-xs text-muted">
            {s?.enabled
              ? `Depuis le ${date(s.confirmed_at)}. À chaque connexion, un code de votre application vous est demandé après le mot de passe. Codes de secours restants : ${s.recovery_codes_left}.`
              : "Protégez votre compte : même avec votre mot de passe, personne ne pourra se connecter sans le code affiché sur votre téléphone (Google Authenticator, Microsoft Authenticator, 2FAS…)."}
          </p>
        </div>
      </div>
      {s?.required && !s.enabled && <div className="mt-3"><Alert tone="info">Votre administrateur exige la double authentification : configurez-la pour accéder au reste du back-office.</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-2">
        {s && !s.enabled && (
          <button type="button" className="btn btn-primary" onClick={() => setStep("password")}>
            <ShieldCheck size={16} /> Activer
          </button>
        )}
        {s?.enabled && (
          <>
            <button type="button" className="btn" onClick={() => setStep("renew")}>Nouveaux codes de secours</button>
            {!s.required && (
              <button type="button" className="btn btn-ghost text-red-700" onClick={() => setStep("disable")}>
                Désactiver
              </button>
            )}
          </>
        )}
      </div>

      {(step === "password" || step === "renew") && (
        <Modal title={step === "password" ? "Activer la double authentification" : "Nouveaux codes de secours"} onClose={reset}>
          <form onSubmit={(e) => { e.preventDefault(); if (step === "password") start(); else renew(); }} className="space-y-4">
            <p className="text-sm text-muted">{step === "password" ? "Confirmez d’abord votre mot de passe." : "Les anciens codes de secours ne fonctionneront plus. Confirmez votre mot de passe."}</p>
            <Field label="Mot de passe" error={errors.password}>
              <PasswordInput className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
            </Field>
            {error && !errors.password && <Alert>{error}</Alert>}
            <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? "Vérification…" : "Continuer"}</button>
          </form>
        </Modal>
      )}

      {step === "scan" && setup && (
        <Modal title="Scannez le QR code" onClose={reset}>
          <form onSubmit={(e) => { e.preventDefault(); confirm(); }} className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Installez une application d’authentification sur votre téléphone (Google Authenticator, Microsoft Authenticator ou 2FAS).</li>
              <li>Dans l’application, touchez « + » puis « Scanner un QR code ».</li>
              <li>Saisissez ci-dessous le code à 6 chiffres qui s’affiche.</li>
            </ol>
            <div className="flex flex-col items-center gap-2 rounded-lg border border-line p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré localement (data:) */}
              {qr ? <img src={qr} alt="QR code à scanner avec l’application d’authentification" width={220} height={220} /> : <div className="size-[220px] animate-pulse rounded bg-chip" />}
              <p className="text-center text-[11px] text-muted">Impossible de scanner ? Saisissez cette clé dans l’application :</p>
              <code className="rounded bg-chip px-2 py-1 font-mono text-xs tracking-wider select-all">{setup.secret}</code>
            </div>
            <Field label="Code à 6 chiffres" error={errors.code}>
              <input className="input text-center font-mono text-lg tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, ""))} required autoFocus />
            </Field>
            {error && !errors.code && <Alert>{error}</Alert>}
            <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? "Vérification…" : "Activer"}</button>
          </form>
        </Modal>
      )}

      {step === "codes" && (
        <Modal title="Vos codes de secours" onClose={reset}>
          <div className="space-y-4">
            <Alert tone="info">Gardez ces codes en lieu sûr (papier, coffre-fort de mots de passe). Chacun permet une connexion si vous n’avez plus votre téléphone. Ils ne seront plus jamais affichés.</Alert>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-chip/50 p-4 font-mono text-sm">
              {codes.map((c) => (
                <span key={c} className="select-all">{c}</span>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn flex-1" onClick={() => navigator.clipboard?.writeText(codesText)}>
                <Copy size={15} /> Copier
              </button>
              <a className="btn flex-1" download="codes-de-secours-pharmaconnect.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Codes de secours — back-office PharmaConnect\n\n${codesText}\n`)}`}>
                <Download size={15} /> Télécharger
              </a>
            </div>
            <button type="button" className="btn btn-primary w-full" onClick={reset}>J’ai mis mes codes en lieu sûr</button>
          </div>
        </Modal>
      )}

      {step === "disable" && (
        <Modal title="Désactiver la double authentification" onClose={reset}>
          <form onSubmit={(e) => { e.preventDefault(); disable(); }} className="space-y-4">
            <p className="text-sm text-muted">Votre compte ne sera plus protégé que par le mot de passe.</p>
            <Field label="Mot de passe" error={errors.password}>
              <PasswordInput className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
            </Field>
            <Field label="Code de l’application ou code de secours" error={errors.code}>
              <input className="input font-mono" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={20} />
            </Field>
            {error && !errors.password && !errors.code && <Alert>{error}</Alert>}
            <button type="submit" className="btn w-full text-red-700" disabled={busy}>{busy ? "Vérification…" : "Désactiver"}</button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
