"use client";

import { useEffect, useState } from "react";

/**
 * Application installable : enregistre le service worker dès l'ouverture (et non plus seulement
 * à l'activation des alertes), et signale la perte de connexion par un bandeau.
 */
export function InstallSupport() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (online) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[100] bg-amber-900 px-4 py-2 text-center text-[13px] text-amber-50">
      <strong>Hors connexion.</strong> Les modifications (stock, caisse, commandes) sont impossibles sans Internet. Les données affichées peuvent ne plus être à jour.
    </div>
  );
}
