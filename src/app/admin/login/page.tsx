import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion — Back-office PharmaConnect" };

export default function LoginPage() {
  return <LoginForm />;
}
