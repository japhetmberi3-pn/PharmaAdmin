"use client";

import { Deliveries } from "@/components/deliveries/Deliveries";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";

/** Livraisons à domicile de l'officine : ses commandes et ses livreurs. */
export default function OfficineDeliveries() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  return <Deliveries base={officineApi(shopId)} canManage={!!ws.data?.permissions.includes("officine.orders.manage")} officine />;
}
