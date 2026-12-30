import Link from "next/link";
import type { Comment, Topic } from "@/domain/blog";
import { CategoryLabel } from "@/components/molecules/category-label/category-label";
import { CommentList } from "@/components/organisms/comment-list/comment-list";
import styles from "./topic-detail.module.css";

type TopicDetailProps = {
  topic: Topic;
  comments: Comment[];
};

export function TopicDetail({ topic, comments }: TopicDetailProps) {
  return (
    <>
      <Link href="/">← Retour aux sujets</Link>
      <article className={styles.article}>
        <CategoryLabel color={topic.category.color} name={topic.category.name} />
        <h1>{topic.title}</h1>
        <p className={styles.meta}>Publié par {topic.author.displayName}</p>
        <p className={styles.body}>{topic.body}</p>
      </article>
      <CommentList comments={comments} />
    </>
  );
}
