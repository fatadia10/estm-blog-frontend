import type { ReactNode } from "react";
import styles from "./state-message.module.css";

type StateMessageProps = {
  kind: "loading" | "error";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  id?: string;
  tabIndex?: number;
};

/** Chargement ou erreur de service : annoncé, jamais confondu avec une liste vide. */
export function StateMessage({ kind, title, children, action, id, tabIndex }: StateMessageProps) {
  return (
    <section
      aria-busy={kind === "loading" ? true : undefined}
      className={`${styles.message} ${kind === "error" ? styles.error : ""}`}
      id={id}
      role={kind === "error" ? "alert" : "status"}
      tabIndex={tabIndex}
    >
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
      {action}
    </section>
  );
}
