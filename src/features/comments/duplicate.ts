import type { Comment } from "@/domain/blog";

/**
 * Marge sur l'horloge du service, qui n'est pas celle du site : quelques secondes seulement. Une marge large
 * ferait prendre pour un succès un commentaire identique publié un peu avant (texte répété volontairement).
 */
export const CLOCK_TOLERANCE_MS = 5_000;

/**
 * Après un résultat incertain : le commentaire existe-t-il déjà ? Même auteur (identifiant), même texte,
 * créé après le début de l'envoi (à la marge d'horloge près) ET absent du fil connu au moment de l'envoi
 * (`knownIds`) : un commentaire déjà publié avant n'est jamais pris pour le résultat de cet envoi. Sert à ne pas renvoyer à l'aveugle (le contrat n'offre aucune idempotence).
 */
export function findPublishedDuplicate(comments: Comment[], wanted: { authorId: string; body: string; sentAtMs: number; knownIds: ReadonlySet<string>; parentId?: number }): Comment | undefined {
  const parent = wanted.parentId === undefined ? null : String(wanted.parentId);
  return comments.find(
    (comment) =>
      comment.author.id === wanted.authorId &&
      comment.body.trim() === wanted.body.trim() &&
      comment.parentId === parent &&
      !wanted.knownIds.has(comment.id) &&
      Date.parse(comment.publishedAt) >= wanted.sentAtMs - CLOCK_TOLERANCE_MS,
  );
}
