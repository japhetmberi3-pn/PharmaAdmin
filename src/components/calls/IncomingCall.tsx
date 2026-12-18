"use client";

import Link from "next/link";
import { useState } from "react";
import { PhoneCall, PhoneIncoming, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CallReportForm } from "@/components/crm/forms";
import { useLiveCalls } from "@/lib/calls";
import { duration, type CallRow } from "@/lib/crm";
import { callTitle } from "./CallPanel";

/** Appel en cours, visible sur toutes les pages : appelant identifié, accès à sa fiche, compte rendu à la fin. */
export function IncomingCall() {
  const { can } = useAuth();
  const live = useLiveCalls();
  const [closed, setClosed] = useState<string[]>([]);
  const [reporting, setReporting] = useState<CallRow | null>(null);
  // Fermée pendant la sonnerie, la fenêtre revient si l'on décroche.
  const key = (c: CallRow) => `${c.id}:${c.status}`;
  const calls = (live.data?.calls ?? []).filter((c) => !closed.includes(key(c)));

  return (
    <>
      <div className="fixed top-16 right-4 z-40 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2" aria-live="assertive">
        {calls.map((c) => {
          const ringing = c.status === "ringing";
          return (
            <section key={c.id} className="rounded-lg border border-line bg-white p-4 shadow-xl">
              <div className="flex items-start gap-3">
                <span className={`grid size-9 shrink-0 place-items-center rounded-md ${ringing ? "animate-pulse bg-brand text-white" : "bg-brand-soft text-brand"}`}>{ringing && c.direction === "inbound" ? <PhoneIncoming size={18} /> : <PhoneCall size={18} />}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted">{ringing ? (c.direction === "inbound" ? "Appel entrant" : "Appel sortant") : c.status === "answered" ? (c.source === "phone" ? "Appel depuis votre téléphone" : "Appel en cours") : `Appel terminé · ${duration(c.duration)}`}</p>
                  <p className="truncate text-[15px] font-semibold">{callTitle(c)}</p>
                  {c.contact_label && <p className="text-xs text-muted">{c.contact_display}</p>}
                </div>
                <button type="button" className="btn btn-ghost size-7 px-0" aria-label="Fermer" onClick={() => setClosed((l) => [...l, key(c)])}>
                  <X size={15} />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.crm_account_id ? (
                  <Link href={`/admin/crm/${c.crm_account_id}`} className="btn btn-secondary h-8 px-2.5 text-xs">
                    Ouvrir la fiche
                  </Link>
                ) : (
                  <Link href={`/admin/telephonie?appel=${c.id}`} className="btn btn-secondary h-8 px-2.5 text-xs">
                    Détails
                  </Link>
                )}
                {!c.contact_label && c.contact_number && can("crm.manage") && (
                  <Link href={`/admin/crm?numero=${encodeURIComponent(`+${c.contact_number}`)}`} className="btn btn-secondary h-8 px-2.5 text-xs">
                    Nouvelle fiche
                  </Link>
                )}
                {!ringing && (
                  <button type="button" className="btn btn-primary h-8 px-2.5 text-xs" onClick={() => setReporting(c)}>
                    Compte rendu
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {reporting && <CallReportForm callId={reporting.id} title={callTitle(reporting)} linked={!!reporting.crm_account_id} onClose={() => setReporting(null)} />}
    </>
  );
}
