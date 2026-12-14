"use client";

import { useAuth } from "@/components/AuthProvider";
import { Deliveries } from "@/components/deliveries/Deliveries";

/** Transporteurs de PharmaConnect : livreurs indépendants et sociétés de livraison. */
export default function TransportersPage() {
  const { can } = useAuth();
  return <Deliveries base="" canManage={can("deliveries.manage")} initialView="couriers" />;
}
