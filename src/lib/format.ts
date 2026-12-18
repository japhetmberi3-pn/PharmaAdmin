import type { Tone } from "@/components/ui";

const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("fr-FR");

// Poppins n'a pas l'espace fine insécable (U+202F) du format français : espace insécable classique.
const nbsp = (s: string) => s.replace(/\u202f/g, "\u00a0");
export const fcfa = (v: number | string | null | undefined) => (v === null || v === undefined ? "—" : `${nbsp(money.format(Number(v)))}\u00a0FCFA`);
export const num = (v: number | null | undefined) => (v === null || v === undefined ? "—" : nbsp(number.format(v)));

export function date(v: string | null | undefined, withTime = false) {
  if (!v) return "—";
  const d = new Date(v);
  return d.toLocaleDateString("fr-FR", withTime ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "short", year: "numeric" });
}

export function ago(v: string | null | undefined) {
  if (!v) return "jamais";
  const s = (Date.now() - new Date(v).getTime()) / 1000;
  if (s < 60) return "à l’instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
  return date(v);
}

type Label = [string, Tone];

export const VERIFICATION: Record<string, Label> = {
  pending: ["En attente", "amber"],
  documents_requested: ["Documents demandés", "blue"],
  verified: ["Validée", "green"],
  rejected: ["Refusée", "red"],
};

export const ACCOUNT: Record<string, Label> = {
  active: ["Active", "green"],
  suspended: ["Suspendue", "red"],
};

export const ORDER_STATUS: Record<string, Label> = {
  pending: ["En attente", "amber"],
  confirmed: ["Confirmée", "blue"],
  preparing: ["En préparation", "blue"],
  shipped: ["Expédiée", "lime"],
  delivered: ["Terminée", "green"],
  cancelled: ["Annulée", "red"],
};

export const PAYMENT_STATUS: Record<string, Label> = {
  pending: ["Non payé", "gray"],
  paid: ["Payé", "green"],
  refunded: ["Remboursé", "blue"],
};

export const PAYMENT_METHOD: Record<string, string> = {
  cash_on_delivery: "Paiement à la livraison",
  cash: "Espèces",
  mobile_money: "Mobile Money",
  card: "Carte",
  "non renseigné": "Non renseigné",
};

export const ORDER_TYPE: Record<string, string> = {
  purchase: "Réservation (retrait)",
  delivery: "Livraison",
};

export const USER_ROLE: Record<string, Label> = {
  client: ["Client", "gray"],
  vendeur: ["Pharmacien", "lime"],
  admin: ["Admin du site", "blue"],
};

/** Libellés des actions journalisées (back-office et plateforme). */
export const ACTIONS: Record<string, string> = {
  "texts.updated": "Textes du site modifiés",
  "product.description_updated": "Description d’un médicament modifiée",
  "product.image_updated": "Photo d’un médicament changée",
  "product.image_removed": "Photo d’un médicament retirée",
  "pharmacy.created": "Pharmacie inscrite par PharmaConnect",
  "pharmacy.verified": "Inscription validée",
  "duty.created": "Garde programmée",
  "duty.updated": "Garde modifiée",
  "duty.deleted": "Garde supprimée",
  "promo.created": "Code promo créé",
  "promo.updated": "Code promo modifié",
  "promo.deleted": "Code promo supprimé",
  "pharmacy.rejected": "Inscription refusée",
  "pharmacy.documents_requested": "Documents demandés",
  "pharmacy.suspended": "Pharmacie suspendue",
  "pharmacy.reactivated": "Pharmacie réactivée",
  "pharmacy.updated": "Pharmacie modifiée",
  "user.suspended": "Compte suspendu",
  "user.reactivated": "Compte réactivé",
  "product.created": "Produit ajouté",
  "product.updated": "Fiche produit modifiée",
  "product.stock_corrected": "Stock corrigé",
  "product.archived": "Produit archivé",
  "product.unarchived": "Produit restauré",
  "order.cancelled": "Commande annulée",
  "order.status_changed": "Statut de commande modifié",
  "admin.created": "Administrateur créé",
  "role.member_added": "Rôle attribué",
  "admin.deleted": "Compte supprimé",
  "delivery.assigned": "Livreur attribué à une livraison",
  "delivery.on_the_way": "Livreur parti en livraison",
  "delivery.delivered": "Livraison remise au client",
  "delivery.failed": "Livraison manquée",
  "delivery_method.created": "Service de livraison créé",
  "delivery_method.updated": "Service de livraison modifié",
  "delivery_method.deleted": "Service de livraison supprimé",
  "admin.assignment_added": "Rattaché à une pharmacie",
  "admin.assignment_updated": "Rattachement modifié",
  "admin.assignment_removed": "Retiré d’une pharmacie",
  "role.member_removed": "Rôle retiré",
  "admin.updated": "Administrateur modifié",
  "admin.password_reset": "Mot de passe réinitialisé",
  "admin.password_reset_requested": "Lien « mot de passe oublié » envoyé",
  "admin.password_reset_by_email": "Mot de passe changé via « mot de passe oublié »",
  "admin.two_factor_enabled": "Double authentification activée",
  "admin.two_factor_disabled": "Double authentification désactivée",
  "admin.two_factor_reset": "Double authentification réinitialisée",
  "admin.two_factor_codes_renewed": "Codes de secours renouvelés",
  "officine.supplier.created": "Fournisseur ajouté",
  "officine.supplier.updated": "Fournisseur modifié",
  "officine.purchase.drafted": "Commande fournisseur (brouillon)",
  "officine.purchase.updated": "Commande fournisseur modifiée",
  "officine.purchase.ordered": "Commande fournisseur envoyée",
  "officine.purchase.received": "Livraison réceptionnée",
  "officine.purchase.closed": "Commande fournisseur soldée",
  "officine.purchase.cancelled": "Commande fournisseur annulée",
  "officine.invoice.created": "Facture fournisseur enregistrée",
  "officine.invoice.paid": "Facture fournisseur réglée",
  "officine.invoice.cancelled": "Facture fournisseur annulée",
  "admin.password_changed": "Mot de passe changé",
  "role.created": "Rôle créé",
  "role.updated": "Permissions modifiées",
  "role.deleted": "Rôle supprimé",
  "pharmacy.location": "Position sur la carte modifiée",
  "pharmacy.owner_appointed": "Titulaire nommé",
  "officine.product.created": "Produit ajouté",
  "officine.product.updated": "Fiche produit modifiée",
  "officine.product.published": "Produit mis en vente",
  "officine.product.archived": "Produit retiré de la vente",
  "officine.stock.entree": "Entrée de stock",
  "officine.stock.sortie": "Sortie de stock",
  "officine.stock.ajustement": "Ajustement de stock",
  "officine.stock.inventaire": "Inventaire",
  "officine.batch.withdrawn": "Lot retiré",
  "officine.cash.opened": "Caisse ouverte",
  "officine.cash.closed": "Caisse fermée",
  "officine.cash.deposit": "Entrée d’espèces",
  "officine.cash.withdrawal": "Sortie d’espèces",
  "officine.cash.report_exported": "Rapport de caisse exporté",
  "officine.sale.created": "Vente au comptoir",
  "officine.sale.cancelled": "Vente annulée",
  "officine.expense.recorded": "Dépense enregistrée",
  "officine.expense.cancelled": "Dépense annulée",
  "officine.accounting.settings": "Paramètres comptables modifiés",
  "officine.accounting.category": "Catégorie de dépenses modifiée",
  "officine.accounting.account": "Compte de trésorerie modifié",
  "officine.accounting.exported": "Export comptable",
  "accounting.exported": "Export de la comptabilité consolidée",
  "officine.order.confirmed": "Commande confirmée",
  "officine.order.preparing": "Commande en préparation",
  "officine.order.shipped": "Commande prête / expédiée",
  "officine.order.delivered": "Commande remise",
  "officine.order.cancelled": "Commande annulée",
  "officine.staff.added": "Employé ajouté",
  "officine.staff.updated": "Accès d’un employé modifié",
  "officine.staff.password_reset": "Mot de passe d’un employé réinitialisé",
  "officine.settings.updated": "Informations de l’officine modifiées",
  "subscription.activated": "Abonnement activé",
  "subscription.renewed": "Abonnement renouvelé",
  "subscription.suspended": "Abonnement suspendu",
  "subscription.active": "Abonnement réactivé",
  "subscription.cancelled": "Abonnement résilié",
  "subscription.paid": "Abonnement payé par l’officine",
  "subscription.payment_verified": "Paiement d’abonnement vérifié",
  "subscription.payment_rejected": "Paiement d’abonnement refusé",
  "subscription.plan_created": "Offre d’abonnement créée",
  "subscription.plan_updated": "Offre d’abonnement modifiée",
  "support.reply": "Réponse du support",
  "support.note": "Note interne du support",
  "support.updated": "Ticket mis à jour",
  "support.feedback_updated": "Retour du site traité",
  "broadcast.sent": "Annonce envoyée",
  "content.created": "Contenu créé",
  "content.updated": "Contenu modifié",
  "content.deleted": "Contenu supprimé",
  "report.exported": "Rapport exporté",
  "settings.updated": "Paramètres modifiés",
  "crm.created": "Prospect ajouté",
  "crm.updated": "Fiche commerciale modifiée",
  "crm.stage_changed": "Étape commerciale modifiée",
  "crm.assigned": "Fiche commerciale attribuée",
  "crm.archived": "Fiche commerciale archivée",
  "crm.restored": "Fiche commerciale restaurée",
  "crm.shops_imported": "Pharmacies importées dans le CRM",
  "crm.imported": "Fichier de pharmacies importé dans le CRM",
  "crm.exported": "Portefeuille CRM exporté",
  "call.dialed": "Appel lancé",
  "call.ticket_created": "Demande d’assistance créée depuis un appel",
  "telephony.users_synced": "Lignes Ringover synchronisées",
  "telephony.user_updated": "Ligne Ringover modifiée",
  created: "Création",
  updated: "Modification",
  deleted: "Suppression",
};

export const action = (a: string) => ACTIONS[a] ?? a;

export const SUBSCRIPTION_STATUS: Record<string, Label> = {
  active: ["Actif", "green"],
  suspended: ["Suspendu", "amber"],
  expired: ["Expiré", "red"],
  cancelled: ["Résilié", "gray"],
};

export const months = (n: number) => (n === 12 ? "an" : `${n} mois`);

export const TICKET_STATUS: Record<string, Label> = {
  open: ["Ouvert", "amber"],
  in_progress: ["En cours", "blue"],
  waiting: ["Réponse envoyée", "lime"],
  resolved: ["Résolu", "green"],
  closed: ["Fermé", "gray"],
};

export const TICKET_PRIORITY: Record<string, Label> = {
  basse: ["Basse", "gray"],
  normale: ["Normale", "blue"],
  haute: ["Haute", "amber"],
  urgente: ["Urgente", "red"],
};
