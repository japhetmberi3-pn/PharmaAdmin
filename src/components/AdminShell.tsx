"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Building2, LogOut, Menu, ShieldAlert, UserCog, X } from "lucide-react";
import { LATER, NAV, navAllowed, navFor, OFFICINE_NAV, officineAllowed, officineFrom, officineHome } from "@/lib/nav";
import { useOfficine } from "@/lib/officine";
import { useAuth } from "./AuthProvider";
import { IncomingCall } from "./calls/IncomingCall";
import { Logo } from "./Logo";
import { StaffBell } from "./StaffBell";
import { Empty, Loading } from "./ui";

/**
 * Back-office unique : la barre latérale montre les modules MUZAYA (selon le rôle plateforme)
 * et ceux de l'officine ouverte (selon le rôle DANS cette pharmacie). Les menus suivent les
 * permissions ; les droits réels sont vérifiés par le serveur.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const officine = officineFrom(pathname);
  const workspace = useOfficine(officine?.shopId ?? null);

  useEffect(() => {
    if (status === "guest") router.replace("/admin/login");
  }, [status, router]);

  // Double authentification obligatoire et pas encore configurée : seul « Mon compte » est accessible.
  const mustSetUp2fa = !!user?.two_factor_setup_required;
  useEffect(() => {
    if (mustSetUp2fa && pathname !== "/admin/account") router.replace("/admin/account");
  }, [mustSetUp2fa, pathname, router]);

  if (status !== "authenticated" || !user) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loading label="Vérification de la session…" />
      </div>
    );
  }

  const current = navFor(pathname);
  const officinePerms = workspace.data?.permissions ?? [];
  const officineItem = officine ? OFFICINE_NAV.find((n) => n.path === officine.path) : null;
  const allowed = mustSetUp2fa
    ? pathname === "/admin/account"
    : officine
    ? workspace.isPending || (!workspace.error && (!officineItem || officineAllowed(officineItem, officinePerms)))
    : !current || (user.platform && navAllowed(current, user.permissions));
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const roleLabel = user.role?.name ?? user.pharmacies[0]?.role.name ?? "";

  const sidebar = (
    <nav className="flex h-full flex-col gap-5 overflow-y-auto bg-sidebar px-3 py-4">
      <div className="border-b border-white/10 px-2 pb-4">
        <Logo light />
      </div>

      {user.platform && (
        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">MUZAYA</p>
          <ul className="space-y-1">
            {NAV.filter((n) => navAllowed(n, user.permissions)).map((n) => {
              const active = !officine && current?.href === n.href;
              return (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} className={`nav-item ${active ? "nav-item-active" : ""}`} aria-current={active ? "page" : undefined}>
                    <n.icon size={18} />
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(officine || user.pharmacies.length > 0) && (
        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">Officine</p>
          {user.pharmacies.length > 1 || (officine && !user.pharmacies.some((p) => p.id === officine.shopId)) ? (
            <select
              className="mb-2 h-9 w-full rounded-md border border-white/10 bg-white/[0.06] px-2.5 text-[13px] text-white"
              value={officine?.shopId ?? ""}
              onChange={(e) => {
                const p = user.pharmacies.find((x) => x.id === Number(e.target.value));
                if (p) router.push(officineHome(p.id, p.permissions));
              }}
              aria-label="Changer d’officine"
            >
              {officine && !user.pharmacies.some((p) => p.id === officine.shopId) && <option value={officine.shopId}>{workspace.data?.pharmacy.name ?? "Officine"} (supervision)</option>}
              {!officine && <option value="">Choisir une officine…</option>}
              {user.pharmacies.map((p) => (
                <option key={p.id} value={p.id} className="text-ink">
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            !officine &&
            user.pharmacies[0] && (
              <Link href={officineHome(user.pharmacies[0].id, user.pharmacies[0].permissions)} className="nav-item">
                <Building2 size={18} /> {user.pharmacies[0].name}
              </Link>
            )
          )}
          {officine && (
            <>
              <p className="mb-1.5 px-3 text-[13px] font-semibold text-white">
                {workspace.data?.pharmacy.name ?? "…"}
                {workspace.data?.role && <span className="mt-0.5 block text-[11px] font-normal text-slate-400">{workspace.data.role.name}</span>}
              </p>
              <ul className="space-y-1">
                {OFFICINE_NAV.filter((n) => officineAllowed(n, officinePerms)).map((n) => {
                  const href = `/admin/officine/${officine.shopId}/${n.path}`;
                  const active = officine.path === n.path;
                  return (
                    <li key={n.path}>
                      <Link href={href} onClick={() => setOpen(false)} className={`nav-item ${active ? "nav-item-active" : ""}`} aria-current={active ? "page" : undefined}>
                        <n.icon size={18} />
                        {n.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {user.platform && !officine && (
        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">Prochaines versions</p>
          <ul className="space-y-0.5">
            {LATER.map((n) => (
              <li key={n.label} className="flex h-7 items-center gap-2.5 px-3 text-[12px] text-slate-500" title="Module prévu dans une prochaine version">
                <n.icon size={16} />
                {n.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[240px]">{sidebar}</div>
          <button type="button" className="btn absolute top-4 left-[252px] size-10 bg-white px-0" onClick={() => setOpen(false)} aria-label="Fermer le menu">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-white px-4 sm:px-6">
          <button type="button" className="btn btn-ghost size-10 px-0 lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu">
            <Menu size={20} />
          </button>
          <div className="hidden text-[13px] text-muted lg:block">{officine ? `${workspace.data?.pharmacy.name ?? "Officine"} · ${officineItem?.label ?? ""}` : (current?.label ?? (pathname.startsWith("/admin/mes-notifications") ? "Mes notifications" : "Mon compte"))}</div>
          <div className="flex items-center gap-2">
            <StaffBell />
            <Link href="/admin/account" className="flex items-center gap-2.5 rounded-md py-1 pr-2.5 pl-1 hover:bg-chip">
              <span className="grid size-8 place-items-center rounded-md bg-brand text-[11px] font-semibold text-white">{initials}</span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-[13px] font-medium">{user.name}</span>
                <span className="block text-[11px] text-muted">{roleLabel}</span>
              </span>
            </Link>
            <Link href="/admin/account" className="btn btn-ghost size-10 px-0 sm:hidden" aria-label="Mon compte">
              <UserCog size={18} />
            </Link>
            <button type="button" className="btn btn-ghost size-10 px-0" onClick={() => logout().then(() => router.replace("/admin/login"))} aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut size={18} />
            </button>
          </div>
        </header>
        {!mustSetUp2fa && <IncomingCall />}
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
          {allowed ? (
            children
          ) : (
            <div className="panel">
              <Empty title="Accès refusé">
                <ShieldAlert className="mx-auto mb-2 text-muted" />
                {officine ? "Vous n’avez pas accès à ce module de cette officine." : `Votre profil ne donne pas accès au module « ${current?.label} ».`} Demandez l’accès à un responsable si vous en avez besoin.
              </Empty>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
