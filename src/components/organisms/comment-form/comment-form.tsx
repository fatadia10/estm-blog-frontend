"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef } from "react";
import { ChalkButton } from "@/components/atoms/chalk-button/chalk-button";
import { CommentField } from "@/components/molecules/comment-field/comment-field";
import type { Comment } from "@/domain/blog";
import { INITIAL_COMMENT_STATE, type CommentFormState } from "@/features/comments/comment-state";
import { clearDraft, draftKey, loadDraft, saveDraft } from "@/features/comments/draft-storage";
import styles from "./comment-form.module.css";

type CommentFormProps = {
  /** Action de publication déjà liée au sujet par le serveur. */
  action: (previous: CommentFormState, formData: FormData) => Promise<CommentFormState>;
  topicId: string;
  /** Commentaire auquel on répond ; `null` : commentaire racine. */
  parentId: string | null;
  fieldId: string;
  label: string;
  submitLabel: string;
  value: string;
  onValueChange: (value: string) => void;
  onPublished: (comment: Comment) => void;
  /** Un envoi démarre : la section retire le message de la publication précédente. */
  onStart?: () => void;
  /** Lien de reconnexion, proposé quand la session a expiré. */
  loginHref: string;
  onCancel?: () => void;
  /** Place le focus dans la zone de saisie à l'ouverture (formulaire de réponse). */
  focusOnOpen?: boolean;
};

export function CommentForm({ action, topicId, parentId, fieldId, label, submitLabel, value, onValueChange, onPublished, onStart, loginHref, onCancel, focusOnOpen }: CommentFormProps) {
  const storageKey = draftKey(topicId, parentId);
  const inFlight = useRef(false);
  // Un seul envoi à la fois : le contrat n'offre aucune protection contre les doublons.
  const guarded = useCallback(
    async (previous: CommentFormState, formData: FormData) => {
      if (inFlight.current) return previous;
      inFlight.current = true;
      try {
        return await action(previous, formData);
      } finally {
        inFlight.current = false;
      }
    },
    [action],
  );
  const [state, formAction, pending] = useActionState(guarded, INITIAL_COMMENT_STATE);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const restored = useRef(false);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  });

  // Brouillon retrouvé après une reconnexion (gardé dans cet onglet seulement).
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = loadDraft(storageKey);
    if (saved && valueRef.current === "") onValueChange(saved);
  }, [storageKey, onValueChange]);

  useEffect(() => {
    if (focusOnOpen) areaRef.current?.focus();
  }, [focusOnOpen]);

  useEffect(() => {
    if (pending) onStart?.();
  }, [pending, onStart]);

  const nonce = state.status === "idle" ? null : state.nonce;
  useEffect(() => {
    if (state.status === "success") {
      clearDraft(storageKey);
      onValueChange("");
      onPublished(state.comment);
      if (parentId === null) areaRef.current?.focus(); // commentaire racine : le champ garde le focus
    } else if (state.status === "error") {
      if (state.kind === "session-expired") saveDraft(storageKey, valueRef.current);
      areaRef.current?.focus();
    }
    // Un résultat = un effet : `nonce` identifie le résultat, pas l'objet d'état.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  const fieldError = state.status === "error" && state.kind === "empty-or-long" ? state.message : undefined;
  const generalError = state.status === "error" && state.kind !== "empty-or-long" ? state : undefined;
  const generalId = `${fieldId}-general`;

  return (
    <form
      action={formAction}
      className={styles.form}
      noValidate
      onKeyDown={(event) => {
        if (event.key === "Escape" && onCancel) onCancel();
      }}
    >
      {parentId !== null ? <input name="parent_id" type="hidden" value={parentId} /> : null}
      <CommentField
        describedBy={generalError ? generalId : undefined}
        error={fieldError}
        id={fieldId}
        inputRef={areaRef}
        label={label}
        onChange={onValueChange}
        value={value}
      />
      {generalError ? (
        <div className={styles.general} id={generalId} role="alert">
          <p><span className={styles.prefix}>Erreur : </span>{generalError.message}</p>
          {generalError.kind === "session-expired" ? <Link className={styles.link} href={loginHref}>Se connecter</Link> : null}
        </div>
      ) : null}
      <div className={styles.actions}>
        <ChalkButton disabled={pending} type="submit">{pending ? "Publication en cours…" : submitLabel}</ChalkButton>
        {onCancel ? <ChalkButton onClick={onCancel} type="button">Annuler</ChalkButton> : null}
      </div>
      <p aria-live="polite" className={styles.hidden} role="status">{pending ? "Publication en cours…" : ""}</p>
    </form>
  );
}
