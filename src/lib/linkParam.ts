"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Ouvre l'élément désigné par l'adresse (ex. « ?ticket=12 » depuis une notification).
 * Relu à chaque navigation vers la page, puis retiré de l'adresse.
 */
export function useOpenFromQuery(param: string, open: (id: number) => void) {
  useQueryParam(param, (v) => {
    const id = Number(v);
    if (Number.isInteger(id) && id > 0) open(id);
  });
}

/** Lit un paramètre de l'adresse au chargement de la page, le transmet, puis le retire. */
export function useQueryParam(param: string, apply: (value: string) => void) {
  const pathname = usePathname();
  useEffect(() => {
    const url = new URL(window.location.href);
    const value = url.searchParams.get(param);
    if (value === null) return;
    apply(value);
    url.searchParams.delete(param);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, param]);
}
