import type { Topic } from "@/domain/blog";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import { TopicCard } from "@/components/molecules/topic-card/topic-card";
import styles from "./topic-list.module.css";

type TopicListProps = {
  topics: Topic[];
  id?: string;
  tabIndex?: number;
};

/** Les sujets écrits comme au tableau, numérotés du plus récent au plus ancien ; le premier est entouré à la craie. */
export function TopicList({ topics, id, tabIndex }: TopicListProps) {
  return (
    <section
      aria-labelledby="topics-heading"
      className={styles.contentTarget}
      id={id}
      tabIndex={tabIndex}
    >
      <div className={styles.headingRow}>
        <h2 id="topics-heading">Sujets récents</h2>
        <p>{topics.length} {topics.length > 1 ? "sujets" : "sujet"}</p>
      </div>
      {topics.length === 0 ? (
        <StateMessage headingLevel={3} kind="empty" title="Le tableau est vide">
          Aucun sujet n’est disponible pour le moment.
        </StateMessage>
      ) : (
        <ol aria-labelledby="topics-heading" className={styles.list}>
          {topics.map((topic, index) => (
            <li key={topic.id}>
              {index > 0 ? <ChalkRule /> : null}
              <TopicCard featured={index === 0} number={index + 1} topic={topic} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
