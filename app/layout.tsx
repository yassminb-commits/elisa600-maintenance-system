import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GMAO ELISA 600 — Medizin-Technik Service",
    template: "%s | GMAO ELISA 600",
  },
  description:
    "Gestion de maintenance assistée par ordinateur pour ELISA 600 : équipements, interventions et planning de maintenance.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}