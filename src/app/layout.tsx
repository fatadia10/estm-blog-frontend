import type { Metadata } from "next";
import { Caveat, DM_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Polices auto-hébergées par Next.js au build (téléchargées une fois depuis Google Fonts).
const handFont = Caveat({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-hand-loaded",
});

const bodyFont = DM_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-body-loaded",
});

export const metadata: Metadata = {
  title: "Blog officiel de l'ESTM",
  description: "Actualités, projets et discussions de la communauté ESTM.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html className={`${handFont.variable} ${bodyFont.variable}`} lang="fr">
      <body>{children}</body>
    </html>
  );
}
