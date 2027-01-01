export const DRAFT_PREFIX = "estm-brouillon:";

export const draftKey = (topicId: string, parentId: string | null) => `${DRAFT_PREFIX}${topicId}:${parentId ?? "racine"}`;

/** Brouillon gardé dans cet onglet seulement (sessionStorage), uniquement quand la session a expiré à la publication. */
export function saveDraft(key: string, text: string): void {
  try {
    window.sessionStorage.setItem(key, text);
  } catch {
    // stockage refusé : le texte reste dans la page tant qu'elle est ouverte
  }
}

export function loadDraft(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function clearDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // rien à effacer
  }
}
