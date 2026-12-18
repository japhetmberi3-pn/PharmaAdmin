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
  TicketPercent,
  Package,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Bike,
  Users,
  Plus,
  Type,
  Handshake,
  ListTodo,
  Phone,
  type LucideIcon, Calculator, Landmark } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; permission?: string; any?: string[] };

/** Modules de la V1 (§25), chacun réservé à une permission. */
export const NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Tableau de bord", icon: LayoutDashboard, permission: "dashboard.view" },
  { href: "/admin/pharmacies", label: "Pharmacies", icon: Store, permission: "pharmacies.view" },
  { href: "/admin/pharmacies/inscription", label: "Inscrire une pharmacie", icon: Plus, permission: "pharmacies.validate" },
  { href: "/admin/garde", label: "Pharmacies de garde", icon: Moon, permission: "duty.manage" },
  { href: "/admin/users", label: "Utilisateurs", icon: Users, permission: "users.view" },
  { href: "/admin/products", label: "Catalogue", icon: Package, permission: "products.view" },
  { href: "/admin/stock", label: "Stocks", icon: Boxes, permission: "pharmacies.view" },
  { href: "/admin/orders", label: "Commandes", icon: ShoppingBag, permission: "orders.view" },
  { href: "/admin/promo", label: "Codes promo", icon: TicketPercent, permission: "promo.manage" },
  { href: "/admin/livraisons", label: "Livraisons", icon: Truck, permission: "orders.view" },
  { href: "/admin/transporteurs", label: "Transporteurs", icon: Bike, permission: "orders.view" },
  { href: "/admin/reservations", label: "Réservations", icon: CalendarClock, permission: "reservations.view" },
  { href: "/admin/subscriptions", label: "Abonnements", icon: Repeat, permission: "subscriptions.view" },
  { href: "/admin/crm", label: "CRM", icon: Handshake, permission: "crm.view" },
  { href: "/admin/crm/relances", label: "Relances", icon: ListTodo, permission: "crm.view" },
  { href: "/admin/telephonie", label: "Téléphonie", icon: Phone, permission: "calls.use", any: ["calls.use", "calls.configure"] },
  { href: "/admin/support", label: "Support", icon: Headset, permission: "support.view" },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, permission: "notifications.send" },
  { href: "/admin/contents", label: "Contenus", icon: BookOpen, permission: "contents.manage" },
  { href: "/admin/texts", label: "Textes du site", icon: Type, permission: "contents.manage" },
  { href: "/admin/accounting", label: "Comptabilité", icon: Landmark, permission: "accounting.view" },
  { href: "/admin/reports", label: "Rapports", icon: FileBarChart, permission: "reports.view" },
  { href: "/admin/audit-logs", label: "Journal d’activité", icon: ScrollText, permission: "audit.view" },
  { href: "/admin/personnel", label: "Personnel", icon: ShieldCheck, permission: "admins.manage" },
  { href: "/admin/roles", label: "Rôles et permissions", icon: KeyRound, permission: "admins.manage" },
  { href: "/admin/settings", label: "Paramètres", icon: Settings, permission: "settings.manage" },
];

/** Module visible : sans permission demandée, la sienne, ou l'une de celles listées dans « any ». */
export const navAllowed = (item: NavItem, permissions: string[]) => !item.permission || (item.any ?? [item.permission]).some((p) => permissions.includes(p));

/** Modules prévus par le cahier des charges pour les versions suivantes. */
export const LATER: { label: string; icon: LucideIcon }[] = [
  { label: "Paiements", icon: CreditCard },
];

/** Module de la page : l'adresse la plus précise l'emporte (« /pharmacies/inscription » avant « /pharmacies »). */
export function navFor(pathname: string) {
  return NAV.filter((n) => pathname === n.href || pathname.startsWith(n.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
}

/** Espace d'une officine : modules affichés selon les permissions DANS cette pharmacie. */
export type OfficineNavItem = { path: string; label: string; icon: LucideIcon; permission: string; any?: string[] };

export const OFFICINE_NAV: OfficineNavItem[] = [
  { path: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, permission: "officine.dashboard" },
  { path: "cash", label: "Caisse", icon: Calculator, permission: "officine.sales.sell", any: ["officine.sales.sell", "officine.cash.manage", "officine.finance.view"] },
  { path: "accounting", label: "Comptabilité", icon: Landmark, permission: "officine.accounting.view" },
  { path: "orders", label: "Commandes", icon: ClipboardList, permission: "officine.orders.view" },
  { path: "deliveries", label: "Livraisons", icon: Truck, permission: "officine.orders.view" },
  { path: "transporters", label: "Transporteurs", icon: Bike, permission: "officine.orders.view" },
  { path: "products", label: "Produits", icon: Package, permission: "officine.products.view" },
  { path: "stock", label: "Stocks et lots", icon: Boxes, permission: "officine.stock.view" },
  { path: "purchases", label: "Achats et fournisseurs", icon: Truck, permission: "officine.purchases.view" },
  { path: "team", label: "Équipe", icon: UsersRound, permission: "officine.staff.manage" },
  { path: "activity", label: "Journal de l’officine", icon: Receipt, permission: "officine.staff.manage" },
  { path: "settings", label: "Informations et position", icon: MapPin, permission: "officine.settings" },
  { path: "subscription", label: "Abonnement", icon: Repeat, permission: "officine.finance.view" },
  { path: "support", label: "Assistance PharmaConnect", icon: Headset, permission: "officine.support" },
];

/** Module d'officine visible : sa permission, ou l'une de celles listées dans « any ». */
export const officineAllowed = (item: OfficineNavItem, perms: string[]) => (item.any ?? [item.permission]).some((p) => perms.includes(p));

/** /admin/officine/12/stock → { shopId: 12, path: "stock" } */
export function officineFrom(pathname: string): { shopId: number; path: string } | null {
  const m = /^\/admin\/officine\/(\d+)(?:\/([^/]+))?/.exec(pathname);
  return m ? { shopId: Number(m[1]), path: m[2] ?? "dashboard" } : null;
}

export function officineHome(shopId: number, permissions: string[]) {
  const first = OFFICINE_NAV.find((n) => officineAllowed(n, permissions));
  return `/admin/officine/${shopId}/${first?.path ?? "orders"}`;
}

/**
 * Page d'accueil selon le profil : équipe MUZAYA → premier module autorisé ;
 * employé d'officine → l'espace de sa (première) pharmacie.
 */
export function homeFor(user: { platform: boolean; permissions: string[]; pharmacies: { id: number; permissions: string[] }[] }) {
  if (user.platform) {
    const page = NAV.find((n) => navAllowed(n, user.permissions));
    if (page) return page.href;
  }
  const first = user.pharmacies[0];
  return first ? officineHome(first.id, first.permissions) : "/admin/account";
}

