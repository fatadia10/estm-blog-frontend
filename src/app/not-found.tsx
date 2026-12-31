import Link from "next/link";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import { TopicPageTemplate } from "@/components/templates/topic-page-template/topic-page-template";

export default function NotFound() {
  return (
    <TopicPageTemplate>
      <StateMessage action={<p><Link href="/">Revenir aux sujets</Link></p>} headingLevel={1} kind="not-found" title="Sujet introuvable">
        Ce sujet n’existe pas ou n’est plus disponible.
      </StateMessage>
    </TopicPageTemplate>
  );
}
