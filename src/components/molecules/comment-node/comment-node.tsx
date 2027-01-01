import type { ReactNode } from "react";
import type { Comment } from "@/domain/blog";
import { ChalkArrow } from "@/components/atoms/chalk-arrow/chalk-arrow";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import styles from "./comment-node.module.css";

type CommentNodeProps = {
  comment: Comment;
  /** 0 : écrit à même le tableau ; 1 : réponse en craie jaune, en retrait. Jamais plus profond. */
  level: 0 | 1;
  /** Nom affiché de l'auteur du commentaire auquel on répond. */
  replyTo: string | null;
  /** Trait de craie avant un nouveau commentaire racine. */
  separated?: boolean;
  /** Commandes sous le commentaire (lots 3 et 4) : bouton « Répondre » et formulaire de réponse. */
  extras?: ReactNode;
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

/** Un commentaire (élément de liste). Les réponses sont en craie jaune, en retrait, avec une flèche dessinée. */
export function CommentNode({ comment, level, replyTo, separated = false, extras }: CommentNodeProps) {
  return (
    <li className={`${styles.comment} ${level === 1 ? styles.reply : ""}`} id={`commentaire-${comment.id}`} tabIndex={-1}>
      {separated ? <div className={styles.separator}><ChalkRule /></div> : null}
      <div className={styles.content}>
        {level === 1 ? <ChalkArrow /> : null}
        <p className={styles.meta}>
          <span className={styles.author}>{comment.author.displayName}</span>
          {replyTo ? <span> répond à <span className={styles.author}>{replyTo}</span></span> : null}
          {" · "}
          <time dateTime={comment.publishedAt}>{dateFormat.format(new Date(comment.publishedAt))}</time>
        </p>
        <p className={styles.body}>{comment.body}</p>
      </div>
      {extras ? <div className={styles.extras}>{extras}</div> : null}
    </li>
  );
}
