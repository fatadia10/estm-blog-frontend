import type { ReactNode } from "react";
import styles from "./blog-index-template.module.css";

type BlogIndexTemplateProps = {
  children: ReactNode;
};

/** Cadre de l'accueil : l'en-tête est statique, la page fournit la zone de contenu (liste, chargement ou erreur). */
export function BlogIndexTemplate({ children }: BlogIndexTemplateProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a href="#contenu" className={styles.skipLink}>Aller au contenu</a>
        <p className={styles.school}>École supérieure de technologie et de management</p>
        <h1>Blog officiel de l’ESTM</h1>
        <p>Retrouvez les actualités du campus, les projets et les discussions de la communauté ESTM.</p>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
