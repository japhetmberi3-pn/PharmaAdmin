"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Pencil } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { History } from "@/components/History";
import { StatusDialog } from "@/components/StatusDialog";
import { Alert, Badge, Card, Dl, Loading, PageHeader, StatusBadge, StockBadge, Table } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { date, fcfa, ORDER_STATUS, ORDER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { HistoryEntry, OrderDetail } from "@/lib/types";

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data, error, isPending } = useApi<{ order: OrderDetail; history: HistoryEntry[] }>(`/orders/${id}`);
  const [editing, setEditing] = useState(false);

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const o = data.order;
  const isRes = o.order_type === "purchase";
  const kind = isRes && can("reservations.manage") ? "reservations" : "orders";
  const manage = can(`${kind}.manage`) && !["cancelled", "delivered"].includes(o.status);

  return (
    <>
      <Link href={isRes ? "/admin/reservations" : "/admin/orders"} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> {isRes ? "Réservations" : "Commandes"}
      </Link>
      <PageHeader
        title={<span className="font-mono">{o.tracking_number ?? `#${o.id}`}</span>}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge map={ORDER_STATUS} value={o.status} />
            {o.expired && <Badge tone="red">Expirée</Badge>}
            <span>
              {ORDER_TYPE[o.order_type] ?? o.order_type} · {date(o.created_at, true)}
            </span>
          </span>
        }
        actions={
          manage && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
              <Pencil size={16} /> Changer le statut
            </button>
          )
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_minmax(0,400px)]">
        <div className="min-w-0 space-y-4">
          <Card title="Articles" padded={false}>
            <Table head={["Produit", "Pharmacie", "Qté", "Prix unitaire", "Total", "Stock actuel"]}>
              {o.items.map((i) => (
                <tr key={i.id}>
                  <td className="td font-medium">{i.product?.name ?? "Produit supprimé"}</td>
                  <td className="td">{i.shop ? (can("pharmacies.view") ? <Link href={`/admin/pharmacies/${i.shop.id}`} className="link">{i.shop.name}</Link> : i.shop.name) : "—"}</td>
                  <td className="td tabular-nums">{i.quantity}</td>
                  <td className="td whitespace-nowrap tabular-nums">{fcfa(i.price)}</td>
                  <td className="td whitespace-nowrap tabular-nums">{fcfa(i.total)}</td>
                  <td className="td">{i.product ? <StockBadge stock={i.product.stock} /> : "—"}</td>
                </tr>
              ))}
              <tr>
                <td className="td font-semibold" colSpan={4}>
                  Total
                </td>
                <td className="td font-semibold whitespace-nowrap tabular-nums" colSpan={2}>
                  {fcfa(o.total)}
                </td>
              </tr>
            </Table>
          </Card>
          <Card title="Historique">
            <History entries={data.history} />
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Client">
            <Dl
              rows={[
                ["Nom", o.client ? (can("users.view") ? <Link href={`/admin/users/${o.client.id}`} className="link">{o.client.name}</Link> : o.client.name) : "—"],
                ["E-mail", o.client?.email],
                ["Destinataire", o.recipient_name],
                ["Téléphone", o.phone],
              ]}
            />
          </Card>
          {!isRes && (
            <Card title="Livraison">
              <Dl
                rows={[
                  ["Ville", o.city],
                  ["Quartier", o.neighborhood],
                  ["Adresse", o.address],
                  ["Précisions", o.address_details],
                  ["Créneau", o.delivery_date ? `${date(o.delivery_date)}${o.delivery_time ? ` · ${o.delivery_time}` : ""}` : null],
                  ["Note", o.delivery_note],
                ]}
              />
            </Card>
          )}
          <Card title="Paiement">
            <Dl
              rows={[
                ["Moyen", o.payment_method ? (PAYMENT_METHOD[o.payment_method] ?? o.payment_method) : null],
                ["Statut", <StatusBadge key="s" map={PAYMENT_STATUS} value={o.payment_status} />],
                ["Payé le", o.paid_at ? date(o.paid_at, true) : null],
              ]}
            />
          </Card>
        </div>
      </div>

      {editing && <StatusDialog order={o} kind={kind} onClose={() => setEditing(false)} />}
    </>
  );
}
