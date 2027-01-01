export const COMMENT_MAX_LENGTH = 5000;

/** Le service compte des caractères (points de code), pas des unités UTF-16 : un émoji vaut 1. */
export function countCharacters(text: string): number {
  return Array.from(text).length;
}

export type BodyCheck = { body: string; error?: string };

/** Texte à publier : 1 à 5000 caractères. Les espaces de début et de fin sont retirés ; le reste n'est jamais modifié. */
export function validateCommentBody(raw: unknown): BodyCheck {
  const body = typeof raw === "string" ? raw.trim() : "";
  if (body === "") return { body, error: "Écrivez votre commentaire avant de le publier." };
  const length = countCharacters(body);
  if (length > COMMENT_MAX_LENGTH) return { body, error: `Votre commentaire est trop long : ${length} caractères sur ${COMMENT_MAX_LENGTH} au plus.` };
  return { body };
}

/** `parent_id` : absent (commentaire racine) ou entier strictement positif ; toute autre valeur est refusée. */
export function parseParentId(raw: unknown): { ok: true; parentId: number | undefined } | { ok: false } {
  if (raw === null || raw === undefined || raw === "") return { ok: true, parentId: undefined };
  if (typeof raw !== "string" || !/^[1-9]\d{0,14}$/.test(raw)) return { ok: false };
  return { ok: true, parentId: Number(raw) };
}
