"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import styles from "./retry-button.module.css";

/** Relance le rendu serveur de la page courante, donc une nouvelle lecture du service. */
export function RetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      className={styles.button}
      disabled={isPending}
      onClick={() => startTransition(() => router.refresh())}
      type="button"
    >
      {isPending ? "Nouvelle tentative…" : "Réessayer"}
    </button>
  );
}
