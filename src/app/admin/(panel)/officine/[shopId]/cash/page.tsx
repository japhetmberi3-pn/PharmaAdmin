"use client";

import { CashRegister } from "@/components/CashRegister";
import { Loading, PageHeader } from "@/components/ui";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";

/** Caisse et vente au comptoir de l'officine (§10) : l'écran de travail du caissier. */
export default function OfficineCash() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  if (ws.isPending || !ws.data) return <Loading />;
  const p = ws.data.permissions;

  return (
    <>
      <PageHeader title="Caisse" subtitle="Vente au comptoir, encaissement et reçu. Le stock et les lots sont décomptés à chaque vente ; chaque opération est inscrite au journal de l’officine." />
      <CashRegister
        base={officineApi(shopId, "/cash")}
        perms={{
          sell: p.includes("officine.sales.sell"),
          manage: p.includes("officine.cash.manage"),
          cancel: p.includes("officine.sales.cancel"),
          view: p.includes("officine.finance.view"),
        }}
      />
    </>
  );
}
