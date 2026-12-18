"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { errorMessage } from "@/lib/api";
import { useLiveCalls } from "@/lib/calls";
import { useAction } from "@/lib/hooks";

/**
 * Appeler : par Ringover ou le standard si la ligne du collaborateur est reliée (son poste sonne),
 * sinon avec le téléphone de l'appareil ; l'appel est alors noté pour le compte rendu.
 */
export function CallButton({ number, label = "Appeler", compact = false }: { number: string | null; label?: string; compact?: boolean }) {
  const { can } = useAuth();
  const live = useLiveCalls();
  const dial = useAction<{ number: string }>("post", "/calls/dial");
  const [error, setError] = useState<string | null>(null);
  if (!number) return null;
  const tel = number.startsWith("+") ? number : /^\d{11,}$/.test(number) ? `+${number}` : number;
  const cls = `btn btn-secondary ${compact ? "h-8 px-2.5 text-xs" : ""}`;
  const icon = <Phone size={compact ? 14 : 16} />;
  const failed = error && <span className="max-w-60 text-xs whitespace-normal text-red-700">{error}</span>;
  const run = () => {
    setError(null);
    dial.mutateAsync({ number: tel }).catch((err) => setError(errorMessage(err)));
  };

  if (!can("calls.use") || !live.data?.can_dial || live.data.dial_mode === "phone") {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <a
          className={cls}
          href={`tel:${tel.replace(/[^\d+]/g, "")}`}
          onClick={(e) => {
            e.stopPropagation();
            if (can("calls.use") && live.data?.can_dial) run();
          }}
        >
          {icon} {label}
        </a>
        {failed}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={cls}
        disabled={dial.isPending}
        onClick={(e) => {
          e.stopPropagation();
          run();
        }}
      >
        {icon} {dial.isPending ? "Appel…" : label}
      </button>
      {failed}
    </span>
  );
}
