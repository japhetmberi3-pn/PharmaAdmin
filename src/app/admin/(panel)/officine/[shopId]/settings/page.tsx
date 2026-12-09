"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/maps/LocationPicker";
import { Alert, Card, Field, Loading, PageHeader } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { positionOf, type LatLngLiteral } from "@/lib/geo";
import { useAction } from "@/lib/hooks";
import { officineApi, useOfficine, useShopId, type Workspace } from "@/lib/officine";

/** Informations de l'officine : adresse, téléphone, horaires, présentation et position sur la carte. */
export default function OfficineSettings() {
  const shopId = useShopId();
  const { data, error, isPending } = useOfficine(shopId);
  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  return <SettingsForm key={data.pharmacy.id} shopId={shopId} ws={data} />;
}

function SettingsForm({ shopId, ws }: { shopId: number; ws: Workspace }) {
  const p = ws.pharmacy;
  const [f, setF] = useState({ address: p.address ?? "", phone: p.phone ?? "", hours: p.hours ?? "", about: p.about ?? "" });
  const [position, setPosition] = useState<LatLngLiteral | null>(positionOf(p));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const save = useAction<Record<string, unknown>>("patch", officineApi(shopId, "/settings"));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    try {
      await save.mutateAsync({ ...f, latitude: position?.lat ?? null, longitude: position?.lng ?? null });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit}>
      <PageHeader
        title="Informations et position"
        subtitle={`Ce que voient les clients sur PharmaConnect. Le nom « ${p.name} » ne se modifie que par MUZAYA.`}
        actions={
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            {save.isPending ? "Enregistrement…" : "Enregistrer"}
          </button>
        }
      />
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_1fr]">
        <Card title="Coordonnées">
          <div className="space-y-4">
            <Field label="Adresse" error={errors.address} hint="Rue, quartier, ville (la ville en dernier).">
              <input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
            </Field>
            <Field label="Téléphone" error={errors.phone}>
              <input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            </Field>
            <Field label="Horaires" error={errors.hours}>
              <input className="input" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} placeholder="Lun–Sam, 8h–20h" />
            </Field>
            <Field label="Présentation" error={errors.about}>
              <textarea className="input" rows={4} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} />
            </Field>
          </div>
        </Card>
        <Card title="Position sur la carte" actions={position && <button type="button" className="link text-sm" onClick={() => setPosition(null)}>Retirer</button>}>
          <p className="-mt-2 mb-3 text-sm text-muted">Plan d’accès, itinéraire et « Autour de moi » sur PharmaConnect.</p>
          {errors.latitude && <p className="mb-2 text-sm text-red-700">{errors.latitude}</p>}
          <LocationPicker value={position} onChange={setPosition} address={f.address} />
        </Card>
      </div>
    </form>
  );
}
