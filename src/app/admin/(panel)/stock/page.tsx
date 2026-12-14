"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Pill, ArrowRight, Boxes, CalendarX, ClipboardCheck, PackagePlus, PackageX, Trash2, TrendingDown } from "lucide-react";
import { NewProductDialog } from "@/components/stock/NewProduct";
import { StockMovementDialog, WithdrawBatchDialog, type StockTarget } from "@/components/stock/StockActions";
import { Alert, Badge, Card, Empty, Loading, PageHeader, SearchInput, Stat, Table, Tabs, Toolbar } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { ago, date } from "@/lib/format";
import { useApi } from "@/lib/hooks";

type Kind = "out" | "low" | "expiring" | "expired";
type ShopRow = { id: number; name: string; suspended: boolean; products: number; units: number; out: number; low: number; expiring: number; expired: number; last_movement_at: string | null };
type AlertRow = { batch_id?: number; kind: Kind; product: { id: number; name: string }; pharmacy: { id: number; name: string }; stock?: number; lot?: string; remaining?: number; expiry_date?: string; days_left?: number };
type Data = { can_manage?: boolean; thresholds: { low_stock: number; expiry_days: number }; totals: Record<"pharmacies" | "products" | Kind, number>; pharmacies: ShopRow[]; alerts: AlertRow[] };

const KIND: Record<Kind, [string, "red" | "amber" | "gray"]> = {
  out: ["Rupture", "red"],
  low: ["Stock faible", "amber"],
  expiring: ["Périme bientôt", "amber"],
  expired: ["Périmé", "red"],
};

/** Gestion des stocks de toutes les pharmacies (vue PharmaConnect). */
export default function StockPage() {
  const [alert, setAlert] = useState<"all" | Kind>("all");
  const [shopId, setShopId] = useState("");
  const [search, setSearch] = useState("");
  const [move, setMove] = useState<StockTarget | null>(null);
  const [withdraw, setWithdraw] = useState<AlertRow | null>(null);
  const [adding, setAdding] = useState(false);
  const { data, error, isPending, isFetching } = useApi<Data>("/stock", { alert: alert === "all" ? undefined : alert, shop_id: shopId || undefined, search: search || undefined });

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const t = data.totals;

  return (
    <>
      <PageHeader
        actions={
          data.can_manage && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setAdding(true)}>
                <Pill size={16} /> Ajouter un médicament
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setMove({ type: "entree" })}>
                <PackagePlus size={16} /> Mettre à jour un stock
              </button>
            </div>
          )
        }
        title="Gestion des stocks"
        subtitle="Ce qui manque ou va bientôt périmer dans chaque pharmacie, et les boutons pour le régler."
      />
      <div className="mb-4 grid gap-3 rounded-md border border-line bg-white p-4 text-sm sm:grid-cols-3">
        <p><strong className="text-red-700">Rupture</strong> : plus aucune boîte. Le produit n’est plus réservable sur le site → <em>Ajouter du stock</em> à la livraison.</p>
        <p><strong className="text-amber-700">Stock faible</strong> : {data.thresholds.low_stock} boîtes ou moins → à recommander. Après un comptage, utilisez <em>J’ai compté</em>.</p>
        <p><strong className="text-amber-700">Périme bientôt</strong> : dans moins de {data.thresholds.expiry_days} jours, à vendre en priorité. <strong className="text-red-700">Périmé</strong> → <em>Retirer du rayon</em>.</p>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Médicaments suivis" value={t.products} hint={`${t.pharmacies} pharmacie${t.pharmacies > 1 ? "s" : ""}`} />
        <Stat label="Ruptures" value={<span className={t.out ? "text-red-700" : ""}>{t.out}</span>} hint="Plus aucune boîte" />
        <Stat label="Stocks faibles" value={<span className={t.low ? "text-amber-700" : ""}>{t.low}</span>} hint="À réapprovisionner" />
        <Stat label="À périmer / périmés" value={<span className={t.expired ? "text-red-700" : ""}>{t.expiring + t.expired}</span>} hint={`${t.expiring} proche${t.expiring > 1 ? "s" : ""} · ${t.expired} périmé${t.expired > 1 ? "s" : ""}`} />
      </div>

      <Card title="Par pharmacie" padded={false} className="mb-4">
        {data.pharmacies.length === 0 ? (
          <Empty title="Aucune pharmacie" />
        ) : (
          <Table head={["Pharmacie", "Médicaments", "Ruptures", "Stocks faibles", "Péremption", "Dernière mise à jour", ""]}>
            {data.pharmacies.map((p) => (
              <tr key={p.id} className={shopId === String(p.id) ? "bg-brand-soft/40" : ""}>
                <td className="td">
                  <button type="button" className="font-medium hover:underline" onClick={() => setShopId(shopId === String(p.id) ? "" : String(p.id))} title="Voir seulement ses alertes">
                    {p.name}
                  </button>{" "}
                  {p.suspended && <Badge tone="red">suspendue</Badge>}
                </td>
                <td className="td">
                  {p.products} <span className="text-xs text-muted">({p.units} boîtes)</span>
                </td>
                <td className="td">{p.out ? <Badge tone="red">{p.out}</Badge> : <span className="text-muted">0</span>}</td>
                <td className="td">{p.low ? <Badge tone="amber">{p.low}</Badge> : <span className="text-muted">0</span>}</td>
                <td className="td">
                  {p.expired > 0 && <Badge tone="red">{p.expired} périmé{p.expired > 1 ? "s" : ""}</Badge>} {p.expiring > 0 && <Badge tone="amber">{p.expiring} proche{p.expiring > 1 ? "s" : ""}</Badge>}
                  {p.expired + p.expiring === 0 && <span className="text-muted">—</span>}
                </td>
                <td className="td whitespace-nowrap text-muted">{p.last_movement_at ? ago(p.last_movement_at) : "aucun"}</td>
                <td className="td text-right">
                  <Link href={`/admin/officine/${p.id}/stock`} className="btn btn-ghost h-8 text-sm">
                    Ouvrir son stock <ArrowRight size={14} />
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title={<span className="flex items-center gap-2"><AlertTriangle size={16} className="text-amber-600" /> À traiter</span>} padded={false}>
        <div className="px-5 pt-4">
          <Tabs<"all" | Kind>
            value={alert}
            onChange={setAlert}
            tabs={[
              ["all", "Toutes"],
              ["out", <span key="o" className="inline-flex items-center gap-1"><PackageX size={14} /> Ruptures</span>],
              ["low", <span key="l" className="inline-flex items-center gap-1"><TrendingDown size={14} /> Stocks faibles</span>],
              ["expiring", <span key="e" className="inline-flex items-center gap-1"><CalendarX size={14} /> Périme bientôt</span>],
              ["expired", "Périmés"],
            ]}
          />
          <Toolbar>
            <SearchInput value={search} onChange={setSearch} placeholder="Nom du médicament…" />
            <select className="select" value={shopId} onChange={(e) => setShopId(e.target.value)} aria-label="Pharmacie">
              <option value="">Toutes les pharmacies</option>
              {data.pharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Toolbar>
        </div>
        {data.alerts.length === 0 ? (
          <Empty title="Aucune alerte">
            <Boxes size={16} className="mr-1 inline" /> Rien à faire : tout est en ordre.
          </Empty>
        ) : (
          <Table busy={isFetching} head={["Problème", "Médicament", "Pharmacie", "Ce qu’il faut savoir", ""]}>
            {data.alerts.map((a, i) => (
              <tr key={`${a.kind}-${a.product.id}-${a.lot ?? ""}-${i}`}>
                <td className="td">
                  <Badge tone={KIND[a.kind][1]}>{KIND[a.kind][0]}</Badge>
                </td>
                <td className="td font-medium">{a.product.name}</td>
                <td className="td">{a.pharmacy.name}</td>
                <td className="td text-sm text-muted">
                  {a.kind === "out" || a.kind === "low" ? (
                    <>{a.stock === 0 ? "Plus aucune boîte" : `Plus que ${a.stock} boîte${(a.stock ?? 0) > 1 ? "s" : ""}`}</>
                  ) : (
                    <>
                      {a.remaining} boîte{(a.remaining ?? 0) > 1 ? "s" : ""} (lot {a.lot}) · {a.kind === "expired" ? `périmées depuis le ${date(a.expiry_date)}` : `périment le ${date(a.expiry_date)}, dans ${a.days_left} jour${(a.days_left ?? 0) > 1 ? "s" : ""}`}
                    </>
                  )}
                </td>
                <td className="td">
                  <div className="flex justify-end gap-1">
                    {data.can_manage && (a.kind === "out" || a.kind === "low") && (
                      <>
                        <button type="button" className="btn btn-primary h-8 text-sm" onClick={() => setMove({ type: "entree", shopId: a.pharmacy.id, shopName: a.pharmacy.name, productId: a.product.id, productName: a.product.name, stock: a.stock })}>
                          <PackagePlus size={14} /> Ajouter du stock
                        </button>
                        <button type="button" className="btn btn-ghost h-8 text-sm" title="J’ai compté le rayon" onClick={() => setMove({ type: "inventaire", shopId: a.pharmacy.id, shopName: a.pharmacy.name, productId: a.product.id, productName: a.product.name, stock: a.stock })}>
                          <ClipboardCheck size={14} /> J’ai compté
                        </button>
                      </>
                    )}
                    {data.can_manage && a.batch_id && (
                      <button type="button" className="btn btn-ghost h-8 text-sm text-red-700" onClick={() => setWithdraw(a)}>
                        <Trash2 size={14} /> Retirer du rayon
                      </button>
                    )}
                    {!data.can_manage && (
                      <Link href={`/admin/officine/${a.pharmacy.id}/stock`} className="btn btn-ghost h-8 text-sm">
                        Voir <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {adding && <NewProductDialog pharmacies={data.pharmacies.filter((p) => !p.suspended)} onClose={() => setAdding(false)} />}
      {move && <StockMovementDialog target={move} pharmacies={data.pharmacies} onClose={() => setMove(null)} />}
      {withdraw && withdraw.batch_id && (
        <WithdrawBatchDialog shopId={withdraw.pharmacy.id} batchId={withdraw.batch_id} label={`${withdraw.product.name} · lot ${withdraw.lot} (${withdraw.pharmacy.name})`} onClose={() => setWithdraw(null)} />
      )}
    </>
  );
}
