import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Comment, Topic } from "@/domain/blog";
import { RetryButton } from "@/components/atoms/retry-button/retry-button";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import { TopicPageTemplate } from "@/components/templates/topic-page-template/topic-page-template";
import { TopicDetail } from "@/components/organisms/topic-detail/topic-detail";
import { isLiveUpdateConfigured } from "@/features/comments/comment-feed.server";
import { publishCommentAction } from "@/features/comments/actions";
import { getCurrentMember } from "@/features/session/session";
import { getTopicRepository, parseTopicId } from "@/features/topics/topic-service";

type TopicPageProps = {
  params: Promise<{ id: string }>;
};

type TopicLoad = { status: "found"; topic: Topic; comments: Comment[] } | { status: "missing" } | { status: "error" };

async function loadTopic(topicId: string): Promise<TopicLoad> {
  try {
    const repository = getTopicRepository();
    const topic = await repository.findTopic(topicId);
    if (!topic) return { status: "missing" };
    return { status: "found", topic, comments: await repository.listComments(topicId) };
  } catch {
    return { status: "error" };
  }
}

async function TopicContent({ params }: TopicPageProps) {
  const topicId = parseTopicId((await params).id);
  if (!topicId) notFound();

  const result = await loadTopic(topicId);
  if (result.status === "missing") notFound();
  if (result.status === "error") {
    return (
      <StateMessage action={<RetryButton />} kind="error" title="Ce sujet est momentanément indisponible">
        Le service du blog ne répond pas correctement. Réessayez dans un instant.
      </StateMessage>
    );
  }
  // Le compte se lit à la demande (jamais en cache partagé) ; seul le nom affiché est transmis à l'interface.
  const current = await getCurrentMember();
  return (
    <TopicDetail
      comments={result.comments}
      participation={{
        account: current.status === "member" ? { kind: "member", displayName: current.member.displayName } : { kind: current.status },
        liveUpdates: isLiveUpdateConfigured(),
        publishAction: publishCommentAction.bind(null, topicId),
        loginHref: `/connexion?next=${encodeURIComponent(`/topics/${topicId}`)}`,
      }}
      topic={result.topic}
    />
  );
}

export default function TopicPage({ params }: TopicPageProps) {
  return (
    <TopicPageTemplate>
      <Suspense fallback={<StateMessage kind="loading" title="Chargement du sujet…" />}>
        <TopicContent params={params} />
      </Suspense>
    </TopicPageTemplate>
  );
}
