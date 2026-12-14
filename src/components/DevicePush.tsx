"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushState, PUSH_HINT, sendTestPush, type PushState } from "@/lib/push";
import { Switch } from "./Switch";

/** État des alertes sur cet appareil, avec activation / désactivation. */
export function useDevicePush() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    pushState().then((s) => alive && setState(s)).catch(() => alive && setState("unavailable"));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 5000);
    return () => clearTimeout(t);
  }, [note]);

  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        const s = await enablePush();
        setState(s);
        setNote(s === "on" ? "Alertes activées sur cet appareil." : s === "off" ? "Autorisation non accordée." : PUSH_HINT[s]);
      } else {
        await disablePush();
        setState("off");
        setNote("Alertes désactivées sur cet appareil.");
      }
    } catch {
      setNote("Impossible de modifier les alertes. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      await sendTestPush();
      setNote("Alerte de test envoyée : elle doit apparaître dans quelques secondes.");
    } catch {
      setNote("L’alerte de test n’a pas pu être envoyée.");
    } finally {
      setBusy(false);
    }
  };

  return { state, busy, note, toggle, test };
}

/** Ligne compacte (panneau de la cloche). */
export function DevicePushToggle() {
  const { state, busy, note, toggle } = useDevicePush();
  if (state === null) return null;
  const usable = state === "on" || state === "off";
  return (
    <div className="border-t border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium">Alertes sur cet appareil</div>
          <div className="text-[11px] text-muted">{usable ? (state === "on" ? "Activées" : "Désactivées") : "Indisponibles"}</div>
        </div>
        <Switch checked={state === "on"} onChange={toggle} disabled={!usable || busy} label="Alertes sur cet appareil" />
      </div>
      {!usable && <p className="mt-2 text-[11px] text-muted">{PUSH_HINT[state]}</p>}
      {note && <p className="mt-2 text-[11px] text-brand" role="status">{note}</p>}
    </div>
  );
}

/** Carte complète (page Mes notifications → Réglages). */
export function DevicePushCard() {
  const { state, busy, note, toggle, test } = useDevicePush();
  const usable = state === "on" || state === "off";
  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Notifications sur cet appareil</h2>
          <p className="mt-1 text-xs text-muted">Recevez une alerte comme un message, même quand le back-office est fermé.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs text-muted">{state === null ? "…" : state === "on" ? "Activées" : "Désactivées"}</span>
          <Switch checked={state === "on"} onChange={toggle} disabled={!usable || busy} label="Notifications sur cet appareil" />
        </div>
      </div>
      {state && !usable && <p className="mt-3 text-xs text-muted">{PUSH_HINT[state]}</p>}
      {state === "on" && (
        <button type="button" className="mt-3 text-xs font-medium text-brand hover:underline disabled:opacity-50" onClick={test} disabled={busy}>
          Envoyer une alerte de test
        </button>
      )}
      {note && <p className="mt-3 text-xs text-brand" role="status">{note}</p>}
    </div>
  );
}
