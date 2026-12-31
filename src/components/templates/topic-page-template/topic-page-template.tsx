import type { ReactNode } from "react";
import { SiteHeader } from "@/components/organisms/site-header/site-header";
import styles from "./topic-page-template.module.css";

type TopicPageTemplateProps = {
  children: ReactNode;
};

/** Cadre des pages secondaires (sujet, introuvable) : même identité que l'accueil, un seul `main`. */
export function TopicPageTemplate({ children }: TopicPageTemplateProps) {
  return (
    <div className={styles.page}>
      <SiteHeader variant="compact" />
      <main className={styles.main} id="contenu">{children}</main>
    </div>
  );
}
