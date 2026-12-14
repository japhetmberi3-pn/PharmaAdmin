"use client";

import { useRouter } from "next/navigation";
import { EnrollPharmacy } from "@/components/EnrollPharmacy";
import { PageHeader } from "@/components/ui";

/** Module « Inscrire une pharmacie » : seule voie d'entrée d'une officine sur PharmaConnect. */
export default function EnrollPharmacyPage() {
  const router = useRouter();
  return (
    <>
      <PageHeader
        title="Inscrire une pharmacie"
        subtitle="Les pharmacies ne s’inscrivent pas en ligne : l’équipe crée la fiche de l’officine et le compte de son titulaire, puis lui transmet ses identifiants."
      />
      <EnrollPharmacy inline onClose={() => router.push("/admin/pharmacies")} />
    </>
  );
}
