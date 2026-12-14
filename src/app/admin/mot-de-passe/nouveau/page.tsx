import type { Metadata } from "next";
import { ResetPassword } from "./ResetPassword";

export const metadata: Metadata = { title: "Nouveau mot de passe — Back-office PharmaConnect" };

export default function ResetPasswordPage() {
  return <ResetPassword />;
}
