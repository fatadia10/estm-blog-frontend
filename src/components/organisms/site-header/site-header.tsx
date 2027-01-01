import Link from "next/link";
import { Suspense } from "react";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import { SiteAccount } from "@/components/organisms/site-account/site-account";
import styles from "./site-header.module.css";

type SiteHeaderProps = {
  /** `home` : « ESTM » très grand, titre de la page d'accueil (h1, non cliquable : on y est déjà). `compact` : « ESTM » plus petit, cliquable vers l'accueil (pas un h1 : la page a son propre titre). */
  variant: "home" | "compact";
  /** Cible du lien d'évitement. */
  skipTarget?: string;
};

export function SiteHeader({ variant, skipTarget = "#contenu" }: SiteHeaderProps) {
  // La session se lit à la demande : le reste de l'en-tête reste statique, la zone du compte arrive derrière Suspense.
  const account = (
    <div className={styles.account}>
      <Suspense fallback={null}><SiteAccount /></Suspense>
    </div>
  );
  return (
    <header className={`${styles.header} ${variant === "compact" ? styles.compact : ""}`}>
      <a className={styles.skipLink} href={skipTarget}>Aller au contenu</a>
      {variant === "home" ? (
        <>
          <div className={styles.bar}>
            <p className={styles.school}>École supérieure de technologie et de management</p>
            {account}
          </div>
          <h1>
            <span className={styles.estm}>ESTM</span>
            <span className={styles.subtitle}>Blog officiel</span>
          </h1>
          <div className={styles.underline}><ChalkRule shape="underline" /></div>
          <p className={styles.intro}>Retrouvez les actualités du campus, les projets et les discussions de la communauté ESTM.</p>
        </>
      ) : (
        <div className={styles.bar}>
          <Link aria-label="ESTM, retour à l’accueil" className={styles.estmLink} href="/"><span aria-hidden="true">ESTM</span></Link>
          {account}
        </div>
      )}
    </header>
  );
}
