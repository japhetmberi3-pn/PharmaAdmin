"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Alert, Loading } from "@/components/ui";
import { date, fcfa } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Slip = {
  id: number;
  tracking_number: string | null;
  created_at: string;
  client: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  address: string | null;
  address_details: string | null;
  delivery_date: string | null;
  delivery_time: string | null;
  delivery_note: string | null;
  payment_method: string | null;
  payment_status: string | null;
  delivery_fee: number;
  delivery_method?: string | null;
  pharmacies: { id: number; name: string; address?: string | null; phone?: string | null }[];
  courier: { name: string; phone: string; vehicle: string | null; plate_number: string | null } | null;
  items: { name: string; quantity: number; price: number }[];
};

/**
 * Bon de livraison imprimable (A4 ou ticket) : remis au livreur avec le colis.
 * Le code de remise du client n'y figure jamais (seul le client le connaît).
 */
export function DeliverySlip({ base, orderId, back }: { base: string; orderId: number; back: string }) {
  const q = useApi<Slip>(`${base}/deliveries/${orderId}`);
  const auto = useSearchParams().get("imprimer") === "1";
  const printed = useRef(false);

  useEffect(() => {
    if (auto && q.data && !printed.current) {
      printed.current = true;
      window.setTimeout(() => window.print(), 400);
    }
  }, [auto, q.data]);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Alert>Bon de livraison introuvable.</Alert>;
  const s = q.data;
  const items = s.items.reduce((n, i) => n + i.price * i.quantity, 0);
  const total = items + s.delivery_fee;
  const cash = s.payment_method === "cash_on_delivery" && s.payment_status !== "paid";

  return (
    <>
      <style>{`@media print { body * { visibility: hidden !important; } #bon-livraison, #bon-livraison * { visibility: visible !important; } #bon-livraison { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 0; box-shadow: none; border: 0; } @page { margin: 12mm; } }`}</style>
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link href={back} className="btn btn-ghost">
          <ArrowLeft size={16} /> Retour aux livraisons
        </Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={16} /> Imprimer
        </button>
      </div>
      <div id="bon-livraison" className="mx-auto max-w-3xl rounded-xl border border-line bg-white p-8 text-[13px] text-black">
        <div className="flex items-start justify-between gap-6 border-b-2 border-black pb-4">
          <div>
            <p className="text-xl font-bold">PharmaConnect</p>
            {s.pharmacies.map((p) => (
              <div key={p.id} className="mt-1">
                <p className="font-semibold">{p.name}</p>
                {p.address && <p>{p.address}</p>}
                {p.phone && <p>Tél. {p.phone}</p>}
              </div>
            ))}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold uppercase">Bon de livraison</p>
            <p className="font-mono">{s.tracking_number ?? `#${s.id}`}</p>
            <p>Commande du {date(s.created_at)}</p>
            {s.delivery_date && (
              <p>
                Livraison le {date(s.delivery_date)}
                {s.delivery_time ? ` vers ${s.delivery_time}` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-6">
          <div>
            <p className="text-[11px] font-semibold uppercase text-black/60">Livrer à</p>
            <p className="text-base font-semibold">{s.client}</p>
            {s.phone && <p>Tél. {s.phone}</p>}
            <p>{[s.address, s.neighborhood, s.city].filter(Boolean).join(", ")}</p>
            {s.address_details && <p>{s.address_details}</p>}
            {s.delivery_note && <p className="mt-1 italic">Consigne : {s.delivery_note}</p>}
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-black/60">Livreur</p>
            {s.courier ? (
              <>
                <p className="text-base font-semibold">{s.courier.name}</p>
                <p>Tél. {s.courier.phone}</p>
                {s.courier.plate_number && <p>Plaque {s.courier.plate_number}</p>}
              </>
            ) : (
              <p>Pas encore choisi</p>
            )}
          </div>
        </div>

        <table className="mt-5 w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1.5">Article</th>
              <th className="py-1.5 text-right">Qté</th>
              <th className="py-1.5 text-right">Prix</th>
              <th className="py-1.5 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {s.items.map((i, n) => (
              <tr key={n} className="border-b border-black/15">
                <td className="py-1.5">{i.name}</td>
                <td className="py-1.5 text-right">{i.quantity}</td>
                <td className="py-1.5 text-right">{fcfa(i.price)}</td>
                <td className="py-1.5 text-right">{fcfa(i.price * i.quantity)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={3} className="pt-2 text-right">
                Frais de livraison{s.delivery_method ? ` (${s.delivery_method})` : ""}
              </td>
              <td className="pt-2 text-right">{fcfa(s.delivery_fee)}</td>
            </tr>
            <tr className="text-base font-bold">
              <td colSpan={3} className="pt-1 text-right">
                Total
              </td>
              <td className="pt-1 text-right">{fcfa(total)}</td>
            </tr>
          </tbody>
        </table>

        <div className={`mt-4 rounded border-2 p-3 text-center text-base font-bold ${cash ? "border-black" : "border-black/30"}`}>
          {cash ? `À ENCAISSER AUPRÈS DU CLIENT : ${fcfa(total)}` : "DÉJÀ PAYÉ — rien à encaisser"}
        </div>

        <p className="mt-4 text-[12px]">
          À la remise, le livreur demande au client son <b>code à 4 chiffres</b> (visible dans la commande du client sur PharmaConnect) et le saisit dans son espace livreur.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-8">
          <div className="h-24 border-t border-black pt-1 text-[12px]">Signature du livreur</div>
          <div className="h-24 border-t border-black pt-1 text-[12px]">Signature du client (reçu en bon état)</div>
        </div>
      </div>
    </>
  );
}
