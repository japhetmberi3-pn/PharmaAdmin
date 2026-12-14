"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { ago } from "@/lib/format";
import { badgeCount, notifLink, type StaffNotification } from "@/lib/push";
import { useNotificationActions, useStaffNotifications } from "@/lib/staffNotifications";
import { DevicePushToggle } from "./DevicePush";

/** Cloche de l'en-tête : compteur, panneau Toutes / Non lues, interrupteur des alertes. */
export function StaffBell() {
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const all = useStaffNotifications(false, 12);
  const list = useStaffNotifications(unreadOnly, 12);
  const { read, readAll } = useNotificationActions();
  const count = all.data?.unread_count ?? 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Alerte reçue pendant que le back-office est ouvert : rafraîchit la cloche tout de suite.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e: MessageEvent) => e.data?.type === "bo:push" && all.refetch();
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [all]);

  const openItem = (n: StaffNotification) => {
    if (!n.read_at) read.mutate(n.id);
    setOpen(false);
    const url = notifLink(n.url);
    if (url) router.push(url);
  };

  return (
    <div className="relative" ref={box}>
      <button type="button" className="btn btn-ghost relative size-10 px-0" onClick={() => setOpen((v) => !v)} aria-label={count ? `Notifications, ${count} non lues` : "Notifications"} aria-expanded={open}>
        <Bell size={18} />
        {count > 0 && <span className="absolute top-1 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{badgeCount(count)}</span>}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-14 z-40 overflow-hidden rounded-lg border border-line bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            <div className="flex items-center gap-1">
              <button type="button" className="btn btn-ghost size-8 px-0" onClick={() => readAll.mutate()} disabled={!count} title="Tout marquer comme lu" aria-label="Tout marquer comme lu">
                <CheckCheck size={16} />
              </button>
              <Link href="/admin/mes-notifications?tab=settings" className="btn btn-ghost size-8 px-0" onClick={() => setOpen(false)} title="Réglages" aria-label="Réglages des notifications">
                <Settings size={16} />
              </Link>
            </div>
          </div>
          <div className="flex gap-1 border-b border-line px-3 py-2 text-xs">
            {([[false, "Toutes"], [true, `Non lues${count ? ` (${count})` : ""}`]] as const).map(([v, label]) => (
              <button key={label} type="button" onClick={() => setUnreadOnly(v)} className={`rounded-md px-2.5 py-1 font-medium ${unreadOnly === v ? "bg-brand-soft text-brand" : "text-muted hover:bg-chip"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="max-h-[min(60vh,420px)] overflow-y-auto">
            {list.isLoading ? (
              <p className="px-4 py-8 text-center text-xs text-muted">Chargement…</p>
            ) : !list.data?.notifications.length ? (
              <p className="px-4 py-8 text-center text-xs text-muted">{unreadOnly ? "Aucune notification non lue." : "Aucune notification pour le moment."}</p>
            ) : (
              list.data.notifications.map((n) => (
                <button key={n.id} type="button" onClick={() => openItem(n)} className={`flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-chip ${n.read_at ? "" : "bg-brand-soft/50"}`}>
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{n.title}</span>
                    <span className="line-clamp-2 block text-xs text-muted">{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-muted">{ago(n.created_at)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <DevicePushToggle />
          <Link href="/admin/mes-notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-xs font-medium text-brand hover:bg-chip">
            Voir toutes les notifications
          </Link>
        </div>
      )}
    </div>
  );
}
