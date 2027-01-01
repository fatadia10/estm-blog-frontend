"use client";

import { useEffect } from "react";
import { DRAFT_PREFIX } from "@/features/comments/draft-storage";

/** Après une déconnexion : efface les brouillons gardés dans cet onglet (ils appartiennent au membre qui s'en va). Ne rend rien. */
export function DraftsCleaner() {
  useEffect(() => {
    try {
      for (const key of Object.keys(window.sessionStorage)) if (key.startsWith(DRAFT_PREFIX)) window.sessionStorage.removeItem(key);
    } catch {
      // stockage indisponible : rien à effacer
    }
  }, []);
  return null;
}
