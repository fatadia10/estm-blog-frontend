import Link from "next/link";
import type { Comment, Topic } from "@/domain/blog";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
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
      <Link className={styles.back} href="/">← Retour aux sujets</Link>
      <article className={styles.article}>
        <CategoryLabel name={topic.category.name} />
        <h1>{topic.title}</h1>
        <ChalkRule shape="underline" />
        <p className={styles.meta}>Publié par {topic.author.displayName}</p>
        <p className={styles.body}>{topic.body}</p>
      </article>
      <div className={styles.divider}><ChalkRule /></div>
      <CommentList comments={comments} />
    </>
  );
}
