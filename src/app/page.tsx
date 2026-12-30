import { connection } from "next/server";
import { Suspense } from "react";
import type { Category, Topic } from "@/domain/blog";
import { BlogIndexTemplate } from "@/components/templates/blog-index-template/blog-index-template";
import { CategoryNavigation } from "@/components/organisms/category-navigation/category-navigation";
import { TopicList } from "@/components/organisms/topic-list/topic-list";
import { RetryButton } from "@/components/atoms/retry-button/retry-button";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import { getTopicRepository } from "@/features/topics/topic-service";

async function loadHome(): Promise<{ categories: Category[]; topics: Topic[] } | undefined> {
  // Lecture à chaque requête : jamais figée au build, même si la configuration manque alors.
  await connection();
  try {
    const repository = getTopicRepository();
    const [categories, topics] = await Promise.all([repository.listCategories(), repository.listTopics()]);
    return { categories, topics };
  } catch {
    return undefined;
  }
}

async function HomeContent() {
  const home = await loadHome();
  if (!home) {
    return (
      <StateMessage action={<RetryButton />} id="contenu" kind="error" tabIndex={-1} title="Les sujets sont momentanément indisponibles">
        Le service du blog ne répond pas correctement. Aucun sujet n’est affiché pour éviter de montrer des informations inexactes.
      </StateMessage>
    );
  }
  return (
    <>
      <CategoryNavigation categories={home.categories} />
      <TopicList id="contenu" tabIndex={-1} topics={home.topics} />
    </>
  );
}

export default function Home() {
  return (
    <BlogIndexTemplate>
      <Suspense fallback={<StateMessage id="contenu" kind="loading" tabIndex={-1} title="Chargement des sujets…" />}>
        <HomeContent />
      </Suspense>
    </BlogIndexTemplate>
  );
}
