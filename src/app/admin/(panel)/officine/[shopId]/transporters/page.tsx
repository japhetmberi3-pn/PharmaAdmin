"use client";

import { Deliveries } from "@/components/deliveries/Deliveries";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";

/** Transporteurs de l'officine (et ceux de PharmaConnect, en consultation). */
export default function OfficineTransporters() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  return <Deliveries base={officineApi(shopId)} canManage={!!ws.data?.permissions.includes("officine.orders.manage")} officine initialView="couriers" />;
}
