import type { Comment } from "@/domain/blog";

/** Réunit les commentaires déjà affichés et ceux reçus, sans doublon (le plus récemment reçu l'emporte). */
export function mergeComments(current: Comment[], incoming: Comment[]): Comment[] {
  const byId = new Map<string, Comment>();
  for (const comment of current) byId.set(comment.id, comment);
  for (const comment of incoming) byId.set(comment.id, comment);
  const merged = [...byId.values()];
  if (merged.length === current.length && merged.every((comment, index) => comment === current[index])) return current;
  return merged;
}
