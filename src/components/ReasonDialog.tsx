"use client";

import { useState, type ReactNode } from "react";
import { errorMessage } from "@/lib/api";
import { Alert, Field, Modal } from "./ui";

/**
 * Confirmation d'une action sensible : un motif est demandé, conservé dans le journal d'audit.
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  danger,
  minLength = 5,
  optional,
  placeholder = "Motif de l’action (conservé dans le journal)",
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  minLength?: number;
  optional?: boolean;
  placeholder?: string;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooShort = !optional && reason.trim().length < minLength;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tooShort) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-4">
        {description && <div className="text-sm text-muted">{description}</div>}
        {children}
        <Field label={optional ? "Commentaire (facultatif)" : "Motif"} hint={!optional && `${minLength} caractères minimum.`}>
          <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={placeholder} autoFocus required={!optional} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Annuler
          </button>
          <button type="submit" className={`btn ${danger ? "bg-red-700 text-white hover:bg-red-800" : "btn-primary"}`} disabled={busy || tooShort}>
            {busy ? "Enregistrement…" : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
