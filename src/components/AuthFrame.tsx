import type { ReactNode } from "react";
import { Logo } from "./Logo";

/** Mise en page des écrans hors connexion (mot de passe oublié, nouveau mot de passe). */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-12 lg:flex">
        <Logo light />
        <div>
          <p className="max-w-md text-[26px] leading-tight font-semibold text-white">Pilotez la plateforme PharmaConnect en toute sécurité.</p>
          <p className="mt-4 max-w-md text-slate-400">Chaque changement de mot de passe est enregistré dans le journal du back-office.</p>
        </div>
        <p className="text-xs text-slate-500">Accès réservé à l’équipe PharmaConnect.</p>
      </div>
      <div className="grid place-items-center p-6">
        <div className="w-full max-w-sm space-y-5">
          <div className="lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
