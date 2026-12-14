"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { DeliverySlip } from "@/components/deliveries/DeliverySlip";

export default function DeliverySlipPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense>
      <DeliverySlip base="" orderId={Number(id)} back="/admin/livraisons" />
    </Suspense>
  );
}
