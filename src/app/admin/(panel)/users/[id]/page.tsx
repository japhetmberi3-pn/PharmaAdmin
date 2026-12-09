"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Ban, RotateCcw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { ReasonDialog } from "@/components/ReasonDialog";
import { Alert, Badge, Card, Dl, Empty, Loading, PageHeader, StatusBadge, Table, Tabs } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { action, ago, date, fcfa, ORDER_STATUS, ORDER_TYPE, USER_ROLE, VERIFICATION } from "@/lib/format";
import { useAction, useApi } from "@/lib/hooks";
import type { PlatformUser } from "@/lib/types";

type Detail = {
  user: PlatformUser;
  orders: { id: number; tracking_number: string | null; status: string; order_type: string; total: number; created_at: string }[];
  logins: { action: string; status: string | null; ip: string | null; user_agent: string | null; created_at: string }[];
  history: { actor_name: string | null; event: string; auditable_type: string; auditable_label: string | null; created_at: string }[];
};

const LOGIN: Record<string, string> = { "auth.login": "Connexion", "auth.google": "Connexion Google", "auth.register": "Inscription", "auth.logout": "Déconnexion" };

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data, error, isPending } = useApi<Detail>(`/users/${id}`);
  const [tab, setTab] = useState<"orders" | "logins" | "history">("orders");
  const [dialog, setDialog] = useState<null | "suspend" | "reactivate">(null);
  const suspend = useAction<{ reason: string }>("post", `/users/${id}/suspend`);
  const reactivate = useAction<{ reason: string }>("post", `/users/${id}/reactivate`);

  if (isPending) return <Loading />;
  if (error || !data) return <Alert>{errorMessage(error)}</Alert>;
  const u = data.user;

  return (
    <>
      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Utilisateurs
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <Avatar name={u.name} src={u.profile_photo_url} size={44} />
            {u.name}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge map={USER_ROLE} value={u.role} />
            {u.suspended_at ? <Badge tone="red">Suspendu</Badge> : <Badge tone="green">Actif</Badge>}
            <span>{u.email}</span>
          </span>
        }
        actions={
          can("users.suspend") &&
          (u.suspended_at ? (
            <button type="button" className="btn btn-secondary" onClick={() => setDialog("reactivate")}>
              <RotateCcw size={16} /> Réactiver le compte
            </button>
          ) : (
            <button type="button" className="btn btn-danger" onClick={() => setDialog("suspend")}>
              <Ban size={16} /> Suspendre le compte
            </button>
          ))
        }
      />

      {u.suspended_at && (
        <div className="mb-4">
          <Alert>
            Compte suspendu le {date(u.suspended_at, true)}. Motif : {u.suspension_reason ?? "—"}
          </Alert>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,380px)_1fr]">
        <Card title="Profil">
          <Dl
            rows={[
              ["E-mail", <>{u.email} {u.email_verified ? <Badge tone="green">vérifié</Badge> : <Badge tone="amber">non vérifié</Badge>}</>],
              ["Connexion Google", u.google ? "Oui" : "Non"],
              ["Inscrit le", date(u.created_at)],
              ["Dernière activité", ago(u.last_seen_at)],
              ["Commandes", String(u.orders_count ?? 0)],
              [
                "Pharmacie",
                u.shop ? (
                  <span className="flex flex-wrap items-center gap-2">
                    {can("pharmacies.view") ? <Link href={`/admin/pharmacies/${u.shop.id}`} className="link">{u.shop.name}</Link> : u.shop.name}
                    <StatusBadge map={VERIFICATION} value={u.shop.verification_status} />
                  </span>
                ) : null,
              ],
            ]}
          />
        </Card>

        <div className="min-w-0">
          <Tabs value={tab} onChange={setTab} tabs={[["orders", `Commandes (${data.orders.length})`], ["logins", "Connexions"], ["history", "Historique"]]} />
          <Card padded={false}>
            {tab === "orders" &&
              (data.orders.length === 0 ? (
                <Empty title="Aucune commande" />
              ) : (
                <Table head={["N° de suivi", "Type", "Montant", "Statut", "Date"]}>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="td font-mono text-[13px]">{can("orders.view") ? <Link href={`/admin/orders/${o.id}`} className="link">{o.tracking_number ?? `#${o.id}`}</Link> : (o.tracking_number ?? `#${o.id}`)}</td>
                      <td className="td">{ORDER_TYPE[o.order_type] ?? o.order_type}</td>
                      <td className="td whitespace-nowrap tabular-nums">{fcfa(o.total)}</td>
                      <td className="td">
                        <StatusBadge map={ORDER_STATUS} value={o.status} />
                      </td>
                      <td className="td whitespace-nowrap text-muted">{date(o.created_at)}</td>
                    </tr>
                  ))}
                </Table>
              ))}
            {tab === "logins" &&
              (data.logins.length === 0 ? (
                <Empty title="Aucune connexion enregistrée" />
              ) : (
                <Table head={["Événement", "Résultat", "Adresse IP", "Navigateur", "Date"]}>
                  {data.logins.map((l, i) => (
                    <tr key={i}>
                      <td className="td">{LOGIN[l.action] ?? l.action}</td>
                      <td className="td">{l.status === "failed" ? <Badge tone="red">Échec</Badge> : <Badge tone="green">OK</Badge>}</td>
                      <td className="td font-mono text-[13px]">{l.ip ?? "—"}</td>
                      <td className="td max-w-[280px] truncate text-muted" title={l.user_agent ?? ""}>{l.user_agent ?? "—"}</td>
                      <td className="td whitespace-nowrap text-muted">{date(l.created_at, true)}</td>
                    </tr>
                  ))}
                </Table>
              ))}
            {tab === "history" &&
              (data.history.length === 0 ? (
                <Empty title="Aucun historique" />
              ) : (
                <Table head={["Action", "Élément", "Par", "Date"]}>
                  {data.history.map((h, i) => (
                    <tr key={i}>
                      <td className="td font-medium">{action(h.event)}</td>
                      <td className="td text-muted">
                        {h.auditable_type} {h.auditable_label && `· ${h.auditable_label}`}
                      </td>
                      <td className="td">{h.actor_name ?? "Système"}</td>
                      <td className="td whitespace-nowrap text-muted">{date(h.created_at, true)}</td>
                    </tr>
                  ))}
                </Table>
              ))}
          </Card>
        </div>
      </div>

      {dialog === "suspend" && (
        <ReasonDialog
          title="Suspendre le compte"
          description={<><strong>{u.name}</strong> sera déconnecté immédiatement et ne pourra plus se connecter à PharmaConnect.</>}
          confirmLabel="Suspendre"
          danger
          onConfirm={(reason) => suspend.mutateAsync({ reason })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "reactivate" && <ReasonDialog title="Réactiver le compte" confirmLabel="Réactiver" minLength={3} onConfirm={(reason) => reactivate.mutateAsync({ reason })} onClose={() => setDialog(null)} />}
    </>
  );
}
