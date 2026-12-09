"use client";

import { useState } from "react";
import { ORDER_STATUS } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import type { OrderRow } from "@/lib/types";
import { ReasonDialog } from "./ReasonDialog";
import { Field } from "./ui";

/**
 * Intervention sur une commande ou une réservation : nouveau statut + motif obligatoire.
 * Une annulation libère le stock réservé (côté serveur).
 */
export function StatusDialog({ order, kind, initial, onClose }: { order: OrderRow; kind: "orders" | "reservations"; initial?: string; onClose: () => void }) {
  const choices = Object.keys(ORDER_STATUS).filter((s) => s !== order.status);
  const [status, setStatus] = useState(initial ?? choices[0]);
  const change = useAction<{ status: string; reason: string }>("patch", `/${kind}/${order.id}/status`);
  const cancelling = status === "cancelled";

  return (
    <ReasonDialog
      title={`${kind === "reservations" ? "Réservation" : "Commande"} ${order.tracking_number ?? `#${order.id}`}`}
      description={cancelling ? "L’annulation remet les quantités réservées en stock. Une commande annulée ne peut plus être modifiée." : "Le client et la pharmacie verront le nouveau statut."}
      confirmLabel={cancelling ? "Annuler la commande" : "Changer le statut"}
      danger={cancelling}
      onConfirm={(reason) => change.mutateAsync({ status, reason })}
      onClose={onClose}
    >
      <Field label="Nouveau statut">
        <select className="select w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
          {choices.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS[s][0]}
            </option>
          ))}
        </select>
      </Field>
    </ReasonDialog>
  );
}
