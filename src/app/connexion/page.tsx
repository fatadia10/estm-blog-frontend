import type { Metadata } from "next";
import { Suspense } from "react";
import { StateMessage } from "@/components/molecules/state-message/state-message";
import { LoginPanel } from "@/components/organisms/login-panel/login-panel";
import { TopicPageTemplate } from "@/components/templates/topic-page-template/topic-page-template";
import { loginAction } from "@/features/session/actions";
import { parseLogoutNotice } from "@/features/session/login-state";
import { safeNextPath } from "@/features/session/redirect-target";
import { getCurrentMember } from "@/features/session/session";

export const metadata: Metadata = {
  title: "Connexion — Blog officiel de l'ESTM",
  description: "Connectez-vous avec votre compte ESTM pour participer au blog.",
};

type ConnexionPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function ConnexionContent({ searchParams }: ConnexionPageProps) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next));
  const notice = parseLogoutNotice(first(params.statut));
  const current = await getCurrentMember();
  return (
    <LoginPanel
      action={loginAction}
      next={next}
      notice={notice}
      signedInAs={current.status === "member" ? current.member.displayName : undefined}
    />
  );
}

export default function ConnexionPage({ searchParams }: ConnexionPageProps) {
  return (
    <TopicPageTemplate>
      <Suspense fallback={<StateMessage kind="loading" title="Chargement de la connexion…" />}>
        <ConnexionContent searchParams={searchParams} />
      </Suspense>
    </TopicPageTemplate>
  );
}
