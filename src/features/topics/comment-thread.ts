import type { Comment } from "@/domain/blog";

/** Au-delà de ce niveau, une réponse n'est plus décalée : « X répond à Y » dit à qui elle répond. */
export const MAX_THREAD_LEVEL = 1;

export type ThreadEntry = {
  comment: Comment;
  level: 0 | 1;
  /** Nom affiché de l'auteur du vrai parent ; null pour un commentaire racine ou sans parent connu. */
  replyTo: string | null;
};

function byPublication(a: Comment, b: Comment): number {
  return Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || Number(a.id) - Number(b.id);
}

/**
 * Met les commentaires d'un sujet dans l'ordre de lecture : chaque racine, puis ses réponses
 * en profondeur, chacune dans l'ordre de publication. Ne plante jamais :
 * - parent inconnu, masqué ou absent du sujet : affiché comme racine, sans « répond à » ;
 * - auto-référence ou cycle : les commentaires inatteignables sont ajoutés comme racines ;
 * - niveau plafonné à MAX_THREAD_LEVEL.
 */
export function buildCommentThread(comments: Comment[]): ThreadEntry[] {
  const ids = new Set(comments.map((comment) => comment.id));
  const children = new Map<string, Comment[]>();
  const roots: Comment[] = [];

  for (const comment of comments) {
    if (comment.parentId !== null && comment.parentId !== comment.id && ids.has(comment.parentId)) {
      children.set(comment.parentId, [...(children.get(comment.parentId) ?? []), comment]);
    } else {
      roots.push(comment);
    }
  }

  const result: ThreadEntry[] = [];
  const seen = new Set<string>();

  // Parcours itératif : une très longue chaîne de réponses ne peut pas saturer la pile.
  const walk = (start: Comment) => {
    const stack: Array<{ comment: Comment; depth: number; parent: Comment | null }> = [{ comment: start, depth: 0, parent: null }];
    while (stack.length > 0) {
      const { comment, depth, parent } = stack.pop()!;
      if (seen.has(comment.id)) continue;
      seen.add(comment.id);
      result.push({
        comment,
        level: Math.min(depth, MAX_THREAD_LEVEL) as 0 | 1,
        replyTo: parent ? parent.author.displayName : null,
      });
      const replies = [...(children.get(comment.id) ?? [])].sort(byPublication);
      for (let index = replies.length - 1; index >= 0; index -= 1) {
        stack.push({ comment: replies[index], depth: depth + 1, parent: comment });
      }
    }
  };

  for (const root of [...roots].sort(byPublication)) walk(root);
  for (const orphan of comments.filter((comment) => !seen.has(comment.id)).sort(byPublication)) walk(orphan);
  return result;
}
