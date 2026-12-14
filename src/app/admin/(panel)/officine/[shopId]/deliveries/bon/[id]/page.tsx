"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { DeliverySlip } from "@/components/deliveries/DeliverySlip";
import { officineApi, useShopId } from "@/lib/officine";

export default function OfficineDeliverySlipPage() {
  const shopId = useShopId();
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense>
      <DeliverySlip base={officineApi(shopId)} orderId={Number(id)} back={`/admin/officine/${shopId}/deliveries`} />
    </Suspense>
  );
}
