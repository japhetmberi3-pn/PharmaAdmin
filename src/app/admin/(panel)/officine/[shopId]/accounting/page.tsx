"use client";

import { Ledger } from "@/components/accounting/Ledger";
import { Loading, PageHeader } from "@/components/ui";
import { useOfficine, officineApi, useShopId } from "@/lib/officine";

/** Comptabilité de l'officine : recettes (caisse et commandes), dépenses, résultat, trésorerie, exports et paramètres. */
export default function OfficineAccounting() {
  const shopId = useShopId();
  const ws = useOfficine(shopId);
  if (ws.isPending || !ws.data) return <Loading />;
  const p = ws.data.permissions;

  return (
    <>
      <PageHeader
        title="Comptabilité"
        subtitle="Les recettes viennent automatiquement de la caisse et des commandes remises ; les dépenses sont saisies ici. Rien n’est supprimé : une erreur s’annule avec un motif."
      />
      <Ledger
        base={officineApi(shopId, "/accounting")}
        manage={p.includes("officine.accounting.manage")}
        settings={p.includes("officine.accounting.settings")}
        readOnlyNote="Seul le pharmacien titulaire peut modifier ces paramètres."
      />
    </>
  );
}
