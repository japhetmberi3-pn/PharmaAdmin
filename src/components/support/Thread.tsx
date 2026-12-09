"use client";

import { useState } from "react";
import { Alert } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { date } from "@/lib/format";

export type ThreadMessage = { id: number; author_type: "requester" | "staff"; author_name: string; body: string; internal?: boolean; created_at: string };

/** Fil d'un ticket : messages du demandeur à gauche, réponses de MUZAYA à droite, notes internes en jaune. */
export function Thread({ messages }: { messages: ThreadMessage[] }) {
  return (
    <ol className="space-y-3">
      {messages.map((m) => (
        <li key={m.id} className={`flex ${m.author_type === "staff" ? "justify-end" : ""}`}>
          <div className={`max-w-[85%] rounded-lg border px-3.5 py-2.5 text-[13px] ${m.internal ? "border-amber-200 bg-amber-50" : m.author_type === "staff" ? "border-brand/20 bg-brand-soft" : "border-line bg-white"}`}>
            <p className="mb-1 text-[11px] text-muted">
              {m.internal && <strong className="text-amber-800">Note interne · </strong>}
              {m.author_name} · {date(m.created_at, true)}
            </p>
            <p className="whitespace-pre-line">{m.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Zone de réponse. `internal` : case « note interne » (équipe MUZAYA). */
export function ReplyBox({ onSend, allowInternal = false, disabled }: { onSend: (body: string, internal: boolean) => Promise<unknown>; allowInternal?: boolean; disabled?: string | null }) {
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (disabled) return <p className="text-[13px] text-muted">{disabled}</p>;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(body.trim(), internal);
      setBody("");
      setInternal(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-2">
      <textarea className={`input ${internal ? "border-amber-300 bg-amber-50/50" : ""}`} rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={internal ? "Note visible uniquement par l’équipe MUZAYA" : "Votre message"} required />
      {error && <Alert>{error}</Alert>}
      <div className="flex items-center justify-between gap-2">
        {allowInternal ? (
          <label className="flex items-center gap-2 text-[12px] text-muted">
            <input type="checkbox" className="size-4 accent-brand" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Note interne
          </label>
        ) : (
          <span />
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Envoi…" : internal ? "Ajouter la note" : "Envoyer"}
        </button>
      </div>
    </form>
  );
}
