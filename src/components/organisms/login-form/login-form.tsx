"use client";

import { useActionState, useEffect, useRef } from "react";
import { ChalkButton } from "@/components/atoms/chalk-button/chalk-button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { INITIAL_LOGIN_STATE, type LoginState } from "@/features/session/login-state";
import styles from "./login-form.module.css";

type LoginFormProps = {
  /** Cible de retour déjà validée par le serveur ; elle l'est de nouveau dans l'action. */
  next: string;
  action: (previous: LoginState, formData: FormData) => Promise<LoginState>;
};

const GENERAL_ERROR_ID = "connexion-erreur";

export function LoginForm({ next, action }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_LOGIN_STATE);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const error = state.status === "error" ? state : undefined;
  const generalError = error && error.kind !== "validation" ? error.message : undefined;

  // Après un refus, le focus va au premier champ à corriger (ou au mot de passe, vidé, à ressaisir).
  useEffect(() => {
    if (state.status !== "error") return;
    (state.fieldErrors.email ? emailRef.current : passwordRef.current)?.focus();
  }, [state]);

  return (
    <form action={formAction} className={styles.form} noValidate>
      <input name="next" type="hidden" value={next} />
      {generalError ? <p className={styles.general} id={GENERAL_ERROR_ID} role="alert"><span className={styles.prefix}>Erreur : </span>{generalError}</p> : null}
      <FormField
        autoCapitalize="none"
        autoComplete="email"
        defaultValue={state.email}
        error={error?.fieldErrors.email}
        id="connexion-email"
        inputMode="email"
        inputRef={emailRef}
        label="Adresse e-mail"
        name="email"
        spellCheck={false}
        type="email"
      />
      <FormField
        autoComplete="current-password"
        describedBy={generalError ? GENERAL_ERROR_ID : undefined}
        error={error?.fieldErrors.password}
        id="connexion-mot-de-passe"
        inputRef={passwordRef}
        label="Mot de passe"
        name="password"
        type="password"
      />
      <div className={styles.actions}>
        <ChalkButton disabled={pending} type="submit">{pending ? "Connexion en cours…" : "Se connecter"}</ChalkButton>
      </div>
      <p aria-live="polite" className={styles.hidden} role="status">{pending ? "Connexion en cours…" : ""}</p>
    </form>
  );
}
