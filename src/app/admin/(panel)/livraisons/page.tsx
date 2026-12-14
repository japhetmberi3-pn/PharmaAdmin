"use client";

import { useAuth } from "@/components/AuthProvider";
import { Deliveries } from "@/components/deliveries/Deliveries";

/** Livraisons à domicile de toutes les pharmacies (équipe PharmaConnect). */
export default function DeliveriesPage() {
  const { can } = useAuth();
  return <Deliveries base="" canManage={can("deliveries.manage")} />;
}
