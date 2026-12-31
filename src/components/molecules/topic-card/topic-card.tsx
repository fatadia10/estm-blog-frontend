import Link from "next/link";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import type { Topic } from "@/domain/blog";
import { CategoryLabel } from "@/components/molecules/category-label/category-label";
import styles from "./topic-card.module.css";

type TopicCardProps = {
  topic: Topic;
  /** Numéro d'ordre sur le tableau (1 = le plus récent). Décoratif : la liste ordonnée porte déjà la position. */
  number?: number;
  /** Le sujet le plus récent est souligné d'un trait de craie jaune sous son titre. */
  featured?: boolean;
};

/** Un sujet écrit sur le tableau. Le nom « carte » est historique : aucun cadre, aucune boîte. */
export function TopicCard({ topic, number, featured = false }: TopicCardProps) {
  return (
    <article className={`${styles.topic} ${featured ? styles.featured : ""}`}>
      {number === undefined ? null : <span aria-hidden="true" className={styles.number}>{number}</span>}
      <div className={styles.content}>
        <h3><Link href={`/topics/${topic.id}`}>{topic.title}</Link></h3>
        {featured ? <div className={styles.underline}><ChalkRule shape="underline" /></div> : null}
        <CategoryLabel name={topic.category.name} />
        <p className={styles.excerpt}>{topic.excerpt}</p>
        <p className={styles.meta}>Par {topic.author.displayName}</p>
      </div>
    </article>
  );
}
