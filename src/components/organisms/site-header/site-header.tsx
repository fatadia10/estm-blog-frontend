import Link from "next/link";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import styles from "./site-header.module.css";

type SiteHeaderProps = {
  /** `home` : « ESTM » très grand, titre de la page d'accueil (h1, non cliquable : on y est déjà). `compact` : « ESTM » plus petit, cliquable vers l'accueil (pas un h1 : la page a son propre titre). */
  variant: "home" | "compact";
  /** Cible du lien d'évitement. */
  skipTarget?: string;
};

export function SiteHeader({ variant, skipTarget = "#contenu" }: SiteHeaderProps) {
  return (
    <header className={`${styles.header} ${variant === "compact" ? styles.compact : ""}`}>
      <a className={styles.skipLink} href={skipTarget}>Aller au contenu</a>
      {variant === "home" ? (
        <>
          <p className={styles.school}>École supérieure de technologie et de management</p>
          <h1>
            <span className={styles.estm}>ESTM</span>
            <span className={styles.subtitle}>Blog officiel</span>
          </h1>
          <div className={styles.underline}><ChalkRule shape="underline" /></div>
          <p className={styles.intro}>Retrouvez les actualités du campus, les projets et les discussions de la communauté ESTM.</p>
        </>
      ) : (
        <Link aria-label="ESTM, retour à l’accueil" className={styles.estmLink} href="/"><span aria-hidden="true">ESTM</span></Link>
      )}
    </header>
  );
}
