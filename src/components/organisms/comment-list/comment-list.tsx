import type { Comment } from "@/domain/blog";
import styles from "./comment-list.module.css";

type CommentListProps = {
  comments: Comment[];
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

/** Commentaires à plat, dans l'ordre reçu du service (le regroupement des réponses relève du lot 5). */
export function CommentList({ comments }: CommentListProps) {
  return (
    <section aria-labelledby="comments-heading" className={styles.comments}>
      <h2 id="comments-heading">Commentaires</h2>
      {comments.length === 0 ? (
        <p>Aucun commentaire pour le moment.</p>
      ) : (
        <ul className={styles.list}>
          {comments.map((comment) => (
            <li key={comment.id}>
              <p className={styles.meta}>
                {comment.author.displayName} · <time dateTime={comment.publishedAt}>{dateFormat.format(new Date(comment.publishedAt))}</time>
              </p>
              <p className={styles.body}>{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
