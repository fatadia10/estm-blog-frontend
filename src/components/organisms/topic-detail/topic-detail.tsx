import Link from "next/link";
import type { Comment, Topic } from "@/domain/blog";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import { CategoryLabel } from "@/components/molecules/category-label/category-label";
import { CommentList } from "@/components/organisms/comment-list/comment-list";
import { CommentSection, type ParticipationAccount } from "@/components/organisms/comment-section/comment-section";
import type { CommentFormState } from "@/features/comments/comment-state";
import styles from "./topic-detail.module.css";

type TopicDetailProps = {
  topic: Topic;
  comments: Comment[];
  /** Lots 3 et 4 : publication, réponses et mise à jour automatique. Absent : lecture seule. */
  participation?: {
    account: ParticipationAccount;
    liveUpdates: boolean;
    publishAction: (previous: CommentFormState, formData: FormData) => Promise<CommentFormState>;
    loginHref: string;
    pollIntervalMs?: number;
  };
};

export function TopicDetail({ topic, comments, participation }: TopicDetailProps) {
  return (
    <>
      <Link className={styles.back} href="/">← Retour aux sujets</Link>
      <article className={styles.article}>
        <CategoryLabel name={topic.category.name} />
        <h1>{topic.title}</h1>
        <ChalkRule shape="underline" />
        <p className={styles.meta}>Publié par {topic.author.displayName}</p>
        <p className={styles.body}>{topic.body}</p>
      </article>
      <div className={styles.divider}><ChalkRule /></div>
      {participation ? (
        <CommentSection {...participation} initialComments={comments} topicId={topic.id} />
      ) : (
        <CommentList comments={comments} />
      )}
    </>
  );
}
