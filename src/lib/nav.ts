import {
  Bell,
  Boxes,
  ClipboardList,
  MapPin,
  Receipt,
  UsersRound,
  BookOpen,
  CalendarClock,
  CreditCard,
  FileBarChart,
  Headset,
  KeyRound,
  LayoutDashboard,
  Moon,
  Package,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; permission?: string; any?: string[] };

/** Modules de la V1 (§25), chacun réservé à une permission. */
export const NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Tableau de bord", icon: LayoutDashboard, permission: "dashboard.view" },
  { href: "/admin/pharmacies", label: "Pharmacies", icon: Store, permission: "pharmacies.view" },
  { href: "/admin/users", label: "Utilisateurs", icon: Users, permission: "users.view" },
  { href: "/admin/products", label: "Catalogue", icon: Package, permission: "products.view" },
  { href: "/admin/orders", label: "Commandes", icon: ShoppingBag, permission: "orders.view" },
  { href: "/admin/reservations", label: "Réservations", icon: CalendarClock, permission: "reservations.view" },
  { href: "/admin/subscriptions", label: "Abonnements", icon: Repeat, permission: "subscriptions.view" },
  { href: "/admin/support", label: "Support", icon: Headset, permission: "support.view" },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, permission: "notifications.send" },
  { href: "/admin/contents", label: "Contenus", icon: BookOpen, permission: "contents.manage" },
  { href: "/admin/reports", label: "Rapports", icon: FileBarChart, permission: "reports.view" },
  { href: "/admin/audit-logs", label: "Journal d’activité", icon: ScrollText, permission: "audit.view" },
  { href: "/admin/administrators", label: "Administrateurs", icon: ShieldCheck, permission: "admins.manage" },
  { href: "/admin/roles", label: "Rôles et permissions", icon: KeyRound, permission: "admins.manage" },
  { href: "/admin/settings", label: "Paramètres", icon: Settings, permission: "settings.manage" },
];

/** Modules prévus par le cahier des charges pour les versions suivantes. */
export const LATER: { label: string; icon: LucideIcon }[] = [
  { label: "Paiements", icon: CreditCard },
  { label: "Livraisons", icon: Truck },
  { label: "Pharmacies de garde", icon: Moon },
];

export function navFor(pathname: string) {
  return NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
}

/** Espace d'une officine : modules affichés selon les permissions DANS cette pharmacie. */
export const OFFICINE_NAV: { path: string; label: string; icon: LucideIcon; permission: string }[] = [
  { path: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, permission: "officine.dashboard" },
  { path: "orders", label: "Commandes", icon: ClipboardList, permission: "officine.orders.view" },
  { path: "products", label: "Produits", icon: Package, permission: "officine.products.view" },
  { path: "stock", label: "Stocks et lots", icon: Boxes, permission: "officine.stock.view" },
  { path: "team", label: "Équipe", icon: UsersRound, permission: "officine.staff.manage" },
  { path: "activity", label: "Journal de l’officine", icon: Receipt, permission: "officine.staff.manage" },
  { path: "settings", label: "Informations et position", icon: MapPin, permission: "officine.settings" },
  { path: "subscription", label: "Abonnement", icon: Repeat, permission: "officine.finance.view" },
  { path: "support", label: "Assistance MUZAYA", icon: Headset, permission: "officine.support" },
];

/** /admin/officine/12/stock → { shopId: 12, path: "stock" } */
export function officineFrom(pathname: string): { shopId: number; path: string } | null {
  const m = /^\/admin\/officine\/(\d+)(?:\/([^/]+))?/.exec(pathname);
  return m ? { shopId: Number(m[1]), path: m[2] ?? "dashboard" } : null;
}

export function officineHome(shopId: number, permissions: string[]) {
  const first = OFFICINE_NAV.find((n) => permissions.includes(n.permission));
  return `/admin/officine/${shopId}/${first?.path ?? "orders"}`;
}

/**
 * Page d'accueil selon le profil : équipe MUZAYA → premier module autorisé ;
 * employé d'officine → l'espace de sa (première) pharmacie.
 */
export function homeFor(user: { platform: boolean; permissions: string[]; pharmacies: { id: number; permissions: string[] }[] }) {
  if (user.platform) {
    const page = NAV.find((n) => !n.permission || user.permissions.includes(n.permission));
    if (page) return page.href;
  }
  const first = user.pharmacies[0];
  return first ? officineHome(first.id, first.permissions) : "/admin/account";
}

