"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Field, Modal } from "@/components/ui";
import { api } from "@/lib/api";
import { useCrmOptions } from "./forms";

type Target = {
  id: number;
  name: string;
  contact_name: string | null;
  city: string | null;
  phone_e164: string | null;
};

/** Message WhatsApp à partir d'un modèle : ouvert dans WhatsApp, noté dans l'historique de la fiche. */
export function WhatsAppButton({ account, compact = false }: { account: Target; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!account.phone_e164) return null;
  return (
    <>
      <button
        type="button"
        className={`btn btn-secondary ${compact ? "h-8 px-2.5 text-xs" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <MessageCircle size={compact ? 14 : 16} /> WhatsApp
      </button>
      {open && <Compose account={account} onClose={() => setOpen(false)} />}
    </>
  );
}

function Compose({ account, onClose }: { account: Target; onClose: () => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const options = useCrmOptions();
  const [text, setText] = useState("");
  const fill = (t: string) =>
    t
      .replaceAll("{pharmacie}", account.name)
      .replaceAll("{contact}", account.contact_name ?? "")
      .replaceAll("{ville}", account.city ?? "votre ville")
      .replaceAll("{commercial}", user?.name ?? "")
      .replace(/ {2,}/g, " ")
      .replace(/ ([,.])/g, "$1");
  const href = `https://wa.me/${account.phone_e164}${text.trim() ? `?text=${encodeURIComponent(text.trim())}` : ""}`;

  return (
    <Modal title={`WhatsApp · ${account.name}`} onClose={onClose}>
      <div className="space-y-3">
        {!!options?.whatsapp_templates.length && (
          <div className="flex flex-wrap gap-2">
            {options.whatsapp_templates.map((t) => (
              <button key={t.key} type="button" className="btn btn-secondary h-8 px-2.5 text-xs" onClick={() => setText(fill(t.text))}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <Field label="Message">
          <textarea className="input min-h-36" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <a
            className="btn btn-primary"
            href={href}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              // Noté sans attendre : l'onglet WhatsApp s'ouvre tout de suite.
              void api
                .post(`/crm/accounts/${account.id}/whatsapp`, {
                  number: `+${account.phone_e164}`,
                  message: text.trim() || null,
                })
                .then(
                  () => queryClient.invalidateQueries(),
                  () => undefined,
                );
              onClose();
            }}
          >
            <MessageCircle size={16} /> Ouvrir WhatsApp
          </a>
        </div>
      </div>
    </Modal>
  );
}
