import type { ReactNode } from "react";
import { ChalkRule, type ChalkShape } from "@/components/atoms/chalk-rule/chalk-rule";
import styles from "./state-message.module.css";

export type StateKind = "loading" | "error" | "empty" | "not-found";

type StateMessageProps = {
  kind: StateKind;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  id?: string;
  tabIndex?: number;
  /** Niveau du titre : 1 pour une page entière (introuvable), 2 par défaut, 3 dans une section. */
  headingLevel?: 1 | 2 | 3;
};

// Chaque état a son trait de craie : pointillés (attente), gribouillis (erreur), trait court (rien d'écrit), soulignement (introuvable).
const SHAPE: Record<StateKind, ChalkShape> = {
  loading: "dotted",
  error: "scribble",
  empty: "short",
  "not-found": "underline",
};

/**
 * Chargement, erreur, liste vide ou page introuvable : même tableau, quatre traits.
 * Seuls le chargement et l'erreur sont annoncés (status / alert) ; le vide et l'introuvable restent calmes.
 */
export function StateMessage({ kind, title, children, action, id, tabIndex, headingLevel = 2 }: StateMessageProps) {
  const Heading = `h${headingLevel}` as const;
  const role = kind === "error" ? "alert" : kind === "loading" ? "status" : undefined;
  return (
    <section
      aria-busy={kind === "loading" ? true : undefined}
      className={styles.message}
      data-state={kind}
      id={id}
      role={role}
      tabIndex={tabIndex}
    >
      <Heading>{title}</Heading>
      <ChalkRule shape={SHAPE[kind]} />
      {children ? <p>{children}</p> : null}
      {action}
    </section>
  );
}
