import { redirect } from "next/navigation";

/** Ancienne adresse : le module s'appelle désormais « Personnel ». */
export default function AdministratorsRedirect() {
  redirect("/admin/personnel");
}
