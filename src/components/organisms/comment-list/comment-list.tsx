import type { ReactNode } from "react";
import type { Comment } from "@/domain/blog";
import { buildCommentThread } from "@/features/topics/comment-thread";
import { CommentNode } from "@/components/molecules/comment-node/comment-node";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import styles from "./comment-list.module.css";

type CommentListProps = {
  comments: Comment[];
  /** Commandes sous chaque commentaire (« Répondre »). Absent : lecture seule, comme au lot 1. */
  renderExtras?: (comment: Comment) => ReactNode;
  /** Message juste sous le titre (état de la mise à jour automatique). */
  notice?: ReactNode;
  /** Après la liste : formulaire « Commenter » ou invitation à se connecter. */
  footer?: ReactNode;
};

/** Commentaires écrits à même le tableau ; les réponses sont en retrait. Ordre du DOM = ordre de lecture. */
export function CommentList({ comments, renderExtras, notice, footer }: CommentListProps) {
  const entries = buildCommentThread(comments);
  return (
    <section aria-labelledby="comments-heading" className={styles.comments}>
      <h2 id="comments-heading">Commentaires</h2>
      {notice}
      {entries.length === 0 ? (
        <StateMessage headingLevel={3} kind="empty" title="Rien d’écrit pour l’instant">
          Aucun commentaire pour le moment.
        </StateMessage>
      ) : (
        <ol aria-labelledby="comments-heading" className={styles.list}>
          {entries.map(({ comment, level, replyTo }, index) => (
            <CommentNode comment={comment} extras={renderExtras?.(comment)} key={comment.id} level={level} replyTo={replyTo} separated={level === 0 && index > 0} />
          ))}
        </ol>
      )}
      {footer}
    </section>
  );
}
