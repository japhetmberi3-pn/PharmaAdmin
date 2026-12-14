import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { InstallSupport } from "@/components/InstallSupport";
import "./globals.css";


export const metadata: Metadata = {
  title: "Back-office PharmaConnect — MUZAYA",
  description: "Administration de la plateforme PharmaConnect.",
  robots: { index: false, follow: false },
  applicationName: "PharmaConnect Admin",
};

export const viewport = { themeColor: "#111827" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className="h-full">
      <body className="min-h-full font-sans">
        <InstallSupport />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
