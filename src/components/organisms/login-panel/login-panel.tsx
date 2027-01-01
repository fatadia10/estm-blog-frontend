import Link from "next/link";
import { DraftsCleaner } from "@/components/atoms/drafts-cleaner/drafts-cleaner";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import { LoginForm } from "@/components/organisms/login-form/login-form";
import { LOGOUT_NOTICES, type LoginState, type LogoutNotice } from "@/features/session/login-state";
import styles from "./login-panel.module.css";

type LoginPanelProps = {
  next: string;
  action: (previous: LoginState, formData: FormData) => Promise<LoginState>;
  /** Message honnête après une déconnexion. */
  notice?: LogoutNotice;
  /** Nom affiché d'un membre déjà connecté : le formulaire est alors inutile. */
  signedInAs?: string;
};

/** Page de connexion : titre écrit à la craie, message éventuel, puis formulaire. */
export function LoginPanel({ next, action, notice, signedInAs }: LoginPanelProps) {
  return (
    <section aria-labelledby="connexion-titre" className={styles.panel} id="connexion">
      <h1 id="connexion-titre">Se connecter</h1>
      <ChalkRule shape="underline" />
      {notice ? <DraftsCleaner /> : null}
      {notice ? <p className={styles.notice} role="status">{LOGOUT_NOTICES[notice]}</p> : null}
      {signedInAs ? (
        <>
          <p className={styles.lead}>Vous êtes déjà connecté en tant que <strong>{signedInAs}</strong>.</p>
          <Link className={styles.link} href={next}>Continuer</Link>
        </>
      ) : (
        <>
          <p className={styles.lead}>Entrez l’adresse et le mot de passe de votre compte ESTM pour participer.</p>
          <LoginForm action={action} next={next} />
        </>
      )}
      <Link className={styles.link} href="/">Retour aux sujets</Link>
    </section>
  );
}
