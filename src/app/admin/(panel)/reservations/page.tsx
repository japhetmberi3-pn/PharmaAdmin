"use client";

import { OrdersTable } from "@/components/OrdersTable";
import { PageHeader } from "@/components/ui";

export default function ReservationsPage() {
  return (
    <>
      <PageHeader title="Réservations" subtitle="Médicaments réservés pour un retrait en pharmacie. Une réservation non confirmée sous 48 h est signalée « expirée »." />
      <OrdersTable kind="reservations" />
    </>
  );
}
