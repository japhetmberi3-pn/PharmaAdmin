import type { Metadata } from "next";
import { ForgotPassword } from "./ForgotPassword";

export const metadata: Metadata = { title: "Mot de passe oublié — Back-office PharmaConnect" };

export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
