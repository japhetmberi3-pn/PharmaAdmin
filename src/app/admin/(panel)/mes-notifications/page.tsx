"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trash2 } from "lucide-react";
import { DevicePushCard } from "@/components/DevicePush";
import { Switch } from "@/components/Switch";
import { Alert, Empty, Loading, PageHeader, Tabs } from "@/components/ui";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useQueryParam } from "@/lib/linkParam";
import { notifLink, type StaffNotification } from "@/lib/push";
import { useNotificationActions, useStaffNotifications } from "@/lib/staffNotifications";

type Tab = "all" | "unread" | "settings";
type Category = { key: string; label: string; description: string; push: boolean };

/** Notifications personnelles du membre connecté (équipe PharmaConnect ou officine). */
export default function MyNotificationsPage() {
  const [tab, setTab] = useState<Tab>("all");
  useQueryParam("tab", (t) => (t === "settings" || t === "unread") && setTab(t));
  const counts = useStaffNotifications(false, 1);
  const { readAll } = useNotificationActions();
  const unread = counts.data?.unread_count ?? 0;

  return (
    <>
      <PageHeader
        title="Mes notifications"
        subtitle="Commandes, stock, caisse, assistance et abonnements qui vous concernent."
        actions={
          tab !== "settings" && unread > 0 ? (
            <button type="button" className="btn" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
              <Check size={16} /> Tout marquer comme lu
            </button>
          ) : null
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[["all", "Toutes"], ["unread", `Non lues${unread ? ` (${unread})` : ""}`], ["settings", "Réglages"]]} />
      <div className="mt-4">{tab === "settings" ? <Settings /> : <List unread={tab === "unread"} />}</div>
    </>
  );
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd’hui";
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

function List({ unread }: { unread: boolean }) {
  const q = useStaffNotifications(unread, 100);
  const { read, remove } = useNotificationActions();
  const router = useRouter();

  if (q.isLoading) return <Loading />;
  if (q.isError) return <Alert>Impossible de charger vos notifications.</Alert>;
  const items = q.data?.notifications ?? [];
  if (!items.length) return <div className="panel"><Empty title={unread ? "Aucune notification non lue" : "Aucune notification"}>Vous serez prévenu ici des nouvelles commandes, des ruptures, des écarts de caisse et des demandes d’assistance.</Empty></div>;

  const groups = items.reduce<[string, StaffNotification[]][]>((acc, n) => {
    const label = dayLabel(n.created_at);
    const last = acc[acc.length - 1];
    if (last && last[0] === label) last[1].push(n);
    else acc.push([label, [n]]);
    return acc;
  }, []);

  const open = (n: StaffNotification) => {
    if (!n.read_at) read.mutate(n.id);
    const url = notifLink(n.url);
    if (url) router.push(url);
  };

  return (
    <div className="space-y-5">
      {groups.map(([label, list]) => (
        <section key={label}>
          <h2 className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase first-letter:uppercase">{label}</h2>
          <div className="panel divide-y divide-line">
            {list.map((n) => (
              <div key={n.id} className={`group flex items-start gap-3 px-4 py-3 ${n.read_at ? "" : "bg-brand-soft/50"}`}>
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} />
                <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                  <span className="block text-[13px] font-medium">{n.title}</span>
                  <span className="block text-xs text-muted">{n.message}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">{date(n.created_at, true)}</span>
                </button>
                <div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  {!n.read_at && (
                    <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => read.mutate(n.id)} title="Marquer comme lue" aria-label="Marquer comme lue">
                      <Check size={15} />
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => remove.mutate(n.id)} title="Supprimer" aria-label="Supprimer la notification">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Settings() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ["staff-notification-prefs"], queryFn: () => api.get<{ categories: Category[] }>("/me/notifications/preferences").then((r) => r.data) });
  const save = useMutation({
    mutationFn: (push: Record<string, boolean>) => api.put<{ categories: Category[] }>("/me/notifications/preferences", { push }).then((r) => r.data),
    onSuccess: (data) => qc.setQueryData(["staff-notification-prefs"], data),
  });

  return (
    <div className="grid gap-4 lg:max-w-2xl">
      <DevicePushCard />
      <div className="panel p-5">
        <h2 className="text-sm font-semibold">Alertes par catégorie</h2>
        <p className="mt-1 text-xs text-muted">Couper une catégorie arrête l’alerte sur l’appareil ; la notification reste visible dans la cloche.</p>
        {prefs.isLoading ? (
          <Loading />
        ) : prefs.isError ? (
          <div className="mt-3"><Alert>Impossible de charger vos réglages.</Alert></div>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {prefs.data!.categories.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <div className="text-[13px] font-medium">{c.label}</div>
                  <div className="text-xs text-muted">{c.description}</div>
                </div>
                <Switch checked={c.push} onChange={(v) => save.mutate({ [c.key]: v })} disabled={save.isPending} label={`Alertes ${c.label}`} />
              </li>
            ))}
          </ul>
        )}
        {save.isError && <div className="mt-3"><Alert>Le réglage n’a pas pu être enregistré.</Alert></div>}
      </div>
    </div>
  );
}
