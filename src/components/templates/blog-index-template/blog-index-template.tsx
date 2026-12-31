import type { ReactNode } from "react";
import { SiteHeader } from "@/components/organisms/site-header/site-header";
import styles from "./blog-index-template.module.css";

type BlogIndexTemplateProps = {
  children: ReactNode;
};

/** Cadre de l'accueil : l'en-tête est statique, la page fournit la zone de contenu (liste, chargement ou erreur). */
export function BlogIndexTemplate({ children }: BlogIndexTemplateProps) {
  return (
    <div className={styles.page}>
      <SiteHeader variant="home" />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
