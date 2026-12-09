import { BadgeCheck } from "lucide-react";

export type CertificationInfo = { certified_at: string | null; products_on_sale: number; threshold: number };

/** Badge « Certifiée » (50 produits en vente). */
export function CertifiedTag({ at }: { at: string | null | undefined }) {
  return at ? (
    <span title="Certification PharmaConnect : au moins 50 produits en vente" className="pill bg-emerald-50 text-emerald-800">
      <BadgeCheck size={12} /> Certifiée
    </span>
  ) : null;
}

/** Progression vers la certification. */
export function CertificationCard({ info }: { info: CertificationInfo }) {
  const pct = Math.min(100, Math.round((info.products_on_sale / info.threshold) * 100));
  const left = Math.max(0, info.threshold - info.products_on_sale);
  return (
    <div className="panel px-4 py-3">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
        <BadgeCheck size={13} className={info.certified_at ? "text-brand" : ""} /> Certification PharmaConnect
      </p>
      <p className="mt-1.5 text-xl font-semibold tabular-nums">
        {info.products_on_sale} / {info.threshold}
      </p>
      <div className="mt-2 h-1.5 rounded bg-chip" role="progressbar" aria-valuemin={0} aria-valuemax={info.threshold} aria-valuenow={info.products_on_sale} aria-label="Produits en vente">
        <div className="h-1.5 rounded bg-brand" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">{info.certified_at ? "Certifiée : badge visible sur PharmaConnect." : `Encore ${left} produit${left > 1 ? "s" : ""} en vente pour être certifiée.`}</p>
    </div>
  );
}
