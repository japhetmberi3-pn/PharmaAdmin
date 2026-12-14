"use client";

import { useState } from "react";
import { FileText, Plus, Truck, UsersRound } from "lucide-react";
import { Invoices } from "@/components/purchasing/Invoices";
import { OrderForm } from "@/components/purchasing/OrderForm";
import { Orders } from "@/components/purchasing/Orders";
import { Suppliers } from "@/components/purchasing/Suppliers";
import { PageHeader, Stat, Tabs } from "@/components/ui";
import { fcfa, num } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { officineApi, useOfficine, useShopId } from "@/lib/officine";
import type { PurchasingSummary } from "@/lib/purchasing";

type Tab = "orders" | "suppliers" | "invoices";

/** Achats de l'officine : commandes fournisseurs, livraisons, fournisseurs et factures. */
export default function PurchasesPage() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  const perms = ws.data?.permissions ?? [];
  const manage = perms.includes("officine.purchases.manage");
  const invoices = perms.includes("officine.invoices.manage");
  const summary = useApi<PurchasingSummary>(officineApi(shopId, "/purchasing/summary"));
  const [tab, setTab] = useState<Tab>("orders");
  const [creating, setCreating] = useState(false);
  const s = summary.data;

  return (
    <>
      <PageHeader
        title="Achats et fournisseurs"
        subtitle="Commandes aux grossistes, réception des livraisons (lot et péremption), factures et règlements."
        actions={
          manage ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              <Plus size={16} /> Nouvelle commande
            </button>
          ) : null
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Livraisons attendues" value={s ? num(s.orders_waiting) : "…"} hint={s?.orders_late ? <span className="text-red-700">{s.orders_late} en retard</span> : s?.orders_draft ? `${s.orders_draft} brouillon(s)` : "Aucun retard"} />
        <Stat label="Achats du mois" value={s ? fcfa(s.purchased_month) : "…"} hint="Commandes envoyées ce mois-ci" />
        <Stat label="Factures à payer" value={s ? fcfa(s.to_pay) : "…"} hint={s?.overdue_count ? <span className="text-red-700">{fcfa(s.overdue)} échus ({s.overdue_count})</span> : "Aucune facture échue"} />
        <Stat label="Fournisseurs actifs" value={s ? num(s.suppliers) : "…"} />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["orders", <span key="o" className="inline-flex items-center gap-1.5"><Truck size={14} /> Commandes et livraisons</span>],
          ["suppliers", <span key="s" className="inline-flex items-center gap-1.5"><UsersRound size={14} /> Fournisseurs</span>],
          ["invoices", <span key="i" className="inline-flex items-center gap-1.5"><FileText size={14} /> Factures{s?.overdue_count ? ` (${s.overdue_count} échue${s.overdue_count > 1 ? "s" : ""})` : ""}</span>],
        ]}
      />
      <div className="mt-4">
        {tab === "orders" && <Orders shopId={shopId} manage={manage} />}
        {tab === "suppliers" && <Suppliers shopId={shopId} manage={manage} />}
        {tab === "invoices" && <Invoices shopId={shopId} manage={invoices} />}
      </div>
      {creating && <OrderForm shopId={shopId} onClose={() => setCreating(false)} />}
    </>
  );
}
