"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EnrollPharmacy } from "@/components/EnrollPharmacy";
import { Alert, Loading, PageHeader } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import type { CrmAccount } from "@/lib/crm";
import { useApi } from "@/lib/hooks";
import { useOpenFromQuery } from "@/lib/linkParam";

/** Module « Inscrire une pharmacie » : seule voie d'entrée d'une officine sur PharmaConnect. */
export default function EnrollPharmacyPage() {
  const router = useRouter();
  // Prospect du CRM (« ?crm=12 ») : le formulaire reprend ses coordonnées.
  const [crmId, setCrmId] = useState<number | null>(null);
  useOpenFromQuery("crm", setCrmId);
  const prospect = useApi<{ account: CrmAccount }>(crmId ? `/crm/accounts/${crmId}` : null);
  const a = crmId ? prospect.data?.account : undefined;

  return (
    <>
      <PageHeader
        title="Inscrire une pharmacie"
        subtitle="Les pharmacies ne s’inscrivent pas en ligne : l’équipe crée la fiche de l’officine et le compte de son titulaire, puis lui transmet ses identifiants."
      />
      {crmId && prospect.error ? (
        <Alert>{errorMessage(prospect.error)}</Alert>
      ) : crmId && !a ? (
        <Loading />
      ) : (
        <EnrollPharmacy
          key={crmId ?? "new"}
          inline
          crmAccountId={crmId ?? undefined}
          initial={
            a && {
              name: a.name,
              address: a.address ?? "",
              neighborhood: a.neighborhood ?? "",
              city: a.city ?? "Brazzaville",
              phone: a.phone ?? "",
              owner_name: a.contact_name ?? "",
              owner_email: a.email ?? "",
            }
          }
          onClose={() => router.push(crmId ? `/admin/crm/${crmId}` : "/admin/pharmacies")}
        />
      )}
    </>
  );
}
