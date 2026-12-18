"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound } from "lucide-react";
import { Alert, Field, Modal } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { PasswordInput } from "@/components/PasswordInput";

type Result = { message: string; pharmacy: { id: number; name: string }; credentials: { email: string; password: string } };

const EMPTY = { name: "", address: "", neighborhood: "", city: "Brazzaville", phone: "", hours: "", about: "", owner_name: "", owner_email: "", password: "" };

/**
 * Inscription d'une pharmacie par l'équipe MUZAYA (plus d'inscription en ligne sur le site) :
 * fiche de l'officine + compte du titulaire, validée d'office. Identifiants affichés une seule fois.
 */
export function EnrollPharmacy({ onClose, inline = false, initial, crmAccountId }: { onClose: () => void; inline?: boolean; initial?: Partial<typeof EMPTY>; crmAccountId?: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Result | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ""));
      const { data } = await api.post<Result>("/pharmacies", { ...payload, ...(crmAccountId ? { crm_account_id: crmAccountId } : {}) });
      setDone(data);
      await queryClient.invalidateQueries();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Frame inline={inline} onClose={onClose} title="Pharmacie inscrite">
        <Alert tone="success">
          <strong>{done.pharmacy.name}</strong> est inscrite et validée : elle apparaît sur PharmaConnect.
        </Alert>
        <div className="mt-4 rounded-md border border-line bg-paper px-4 py-3">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <KeyRound size={15} className="text-brand" /> Identifiants du titulaire
          </p>
          <Credential label="E-mail" value={done.credentials.email} />
          <Credential label="Mot de passe" value={done.credentials.password} mono />
        </div>
        <p className="mt-3 text-xs text-muted">
          Ce mot de passe ne sera plus affiché. Transmettez-le au pharmacien en main propre ou par un canal sûr ; il pourra le changer dans son profil.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={inline && !crmAccountId ? () => { setDone(null); setForm(EMPTY); } : onClose}>
            {inline && !crmAccountId ? "Inscrire une autre pharmacie" : "Fermer"}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => router.push(`/admin/pharmacies/${done.pharmacy.id}`)}>
            Ouvrir le dossier
          </button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame inline={inline} onClose={onClose} title={inline ? "Nouvelle pharmacie" : "Inscrire une pharmacie"} wide>
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert>{error}</Alert>}
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Officine</legend>
          <Field label="Nom de la pharmacie" error={errors.name}>
            <input required className="input" value={form.name} onChange={set("name")} placeholder="Pharmacie du Plateau" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field label="Adresse" error={errors.address}>
                <input required className="input" value={form.address} onChange={set("address")} placeholder="Avenue Foch, n° 12" />
              </Field>
            </div>
            <Field label="Quartier" error={errors.neighborhood}>
              <input className="input" value={form.neighborhood} onChange={set("neighborhood")} />
            </Field>
            <Field label="Ville" error={errors.city}>
              <input required className="input" value={form.city} onChange={set("city")} />
            </Field>
            <Field label="Téléphone" error={errors.phone}>
              <input required className="input" value={form.phone} onChange={set("phone")} placeholder="06 123 45 67" inputMode="tel" />
            </Field>
          </div>
          <Field label="Horaires" error={errors.hours} hint="Exemple : Lun–Sam, 8h–20h (affiché « Ouvert / Fermé » sur le site).">
            <input className="input" value={form.hours} onChange={set("hours")} />
          </Field>
          <Field label="Présentation" error={errors.about}>
            <textarea className="input min-h-20 py-2" value={form.about} onChange={set("about")} maxLength={2000} />
          </Field>
        </fieldset>

        <hr className="border-line" />
        <fieldset className="space-y-3">
          <legend className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Pharmacien titulaire</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom complet" error={errors.owner_name}>
              <input required className="input" value={form.owner_name} onChange={set("owner_name")} autoComplete="off" />
            </Field>
            <Field label="E-mail de connexion" error={errors.owner_email}>
              <input required type="email" className="input" value={form.owner_email} onChange={set("owner_email")} autoComplete="off" />
            </Field>
          </div>
          <Field label="Mot de passe (facultatif)" error={errors.password} hint="Laissez vide pour en générer un. Sinon : 10 caractères minimum, avec lettres et chiffres.">
            <PasswordInput className="input font-mono" value={form.password} onChange={set("password")} autoComplete="new-password" />
          </Field>
        </fieldset>

        <p className="text-xs text-muted">La pharmacie est validée d’office : elle apparaît sur le site dès son inscription. Vous pourrez ensuite la placer sur la carte et nommer son équipe depuis son dossier.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Inscription…" : "Inscrire la pharmacie"}
          </button>
        </div>
      </form>
    </Frame>
  );
}

/** Fenêtre (bouton de la liste) ou page entière (menu « Inscrire une pharmacie »). */
function Frame({ inline, onClose, title, wide, children }: { inline: boolean; onClose: () => void; title: string; wide?: boolean; children: React.ReactNode }) {
  if (!inline) {
    return (
      <Modal title={title} onClose={onClose} wide={wide}>
        {children}
      </Modal>
    );
  }
  return (
    <section className={`rounded-lg border border-line bg-white ${wide ? "max-w-3xl" : "max-w-xl"}`}>
      <h2 className="border-b border-line px-5 py-3 text-[15px] font-semibold">{title}</h2>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function Credential({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 flex items-center justify-between gap-3 text-sm">
      <span className="w-28 shrink-0 text-muted">{label}</span>
      <span className={`min-w-0 flex-1 truncate font-medium ${mono ? "font-mono" : ""}`}>{value}</span>
      <button
        type="button"
        className="btn btn-ghost h-8 px-2 text-xs"
        onClick={async () => {
          await navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        aria-label={`Copier ${label.toLowerCase()}`}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copié" : "Copier"}
      </button>
    </div>
  );
}
