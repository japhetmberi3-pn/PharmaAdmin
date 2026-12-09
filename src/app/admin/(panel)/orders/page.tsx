"use client";

import { OrdersTable } from "@/components/OrdersTable";
import { PageHeader } from "@/components/ui";

export default function OrdersPage() {
  return (
    <>
      <PageHeader title="Commandes" subtitle="Toutes les commandes passées sur PharmaConnect, livraisons et retraits en pharmacie." />
      <OrdersTable kind="orders" />
    </>
  );
}
