"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChalkButton } from "@/components/atoms/chalk-button/chalk-button";
import { ChalkRule } from "@/components/atoms/chalk-rule/chalk-rule";
import { CommentForm } from "@/components/organisms/comment-form/comment-form";
import { CommentList } from "@/components/organisms/comment-list/comment-list";
import type { Comment } from "@/domain/blog";
import type { CommentFormState } from "@/features/comments/comment-state";
import { mergeComments } from "@/features/comments/merge-comments";
import { useCommentPolling } from "@/features/comments/use-comment-polling";
import styles from "./comment-section.module.css";

export type ParticipationAccount = { kind: "member"; displayName: string } | { kind: "anonymous" } | { kind: "unavailable" };

type CommentSectionProps = {
  topicId: string;
  initialComments: Comment[];
  account: ParticipationAccount;
  /** Vrai si le serveur peut relire les commentaires avec la clé (la clé elle-même n'est jamais transmise). */
  liveUpdates: boolean;
  publishAction: (previous: CommentFormState, formData: FormData) => Promise<CommentFormState>;
  /** Connexion puis retour à ce sujet. */
  loginHref: string;
  pollIntervalMs?: number;
};

const ROOT = "racine";
/** Le message « publié » reste affiché et annoncé quelques secondes, puis disparaît. */
export const ANNOUNCEMENT_DURATION_MS = 6_000;

/**
 * Fil de commentaires vivant : publication, réponses et nouveaux commentaires sans rechargement.
 * Aucun jeton ni aucune clé ici : la publication passe par une action serveur, la relecture par une route du site.
 */
export function CommentSection({ topicId, initialComments, account, liveUpdates, publishAction, loginHref, pollIntervalMs }: CommentSectionProps) {
  const [comments, setComments] = useState(initialComments);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [openReply, setOpenReply] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState({ text: "", id: 0 });
  const [focusComment, setFocusComment] = useState<string | null>(null);
  // Après un 401, le serveur efface le cookie et la même réponse redessine la page « déconnecté » : on garde les
  // formulaires affichés pour que le message, le texte et le lien de reconnexion ne disparaissent pas sous les yeux du membre.
  const [wasMember, setWasMember] = useState(account.kind === "member");
  if (account.kind === "member" && !wasMember) setWasMember(true);
  const replyButtons = useRef(new Map<string, HTMLButtonElement>());

  const pollState = useCommentPolling({
    topicId,
    enabled: liveUpdates,
    intervalMs: pollIntervalMs,
    onComments: useCallback((incoming: Comment[]) => setComments((current) => mergeComments(current, incoming)), []),
  });

  // Le message disparaît seul ; le minuteur est nettoyé au démontage et quand un nouveau message arrive.
  useEffect(() => {
    if (!announcement.text) return;
    const timer = setTimeout(() => setAnnouncement((current) => (current.id === announcement.id ? { text: "", id: current.id } : current)), ANNOUNCEMENT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [announcement]);

  const clearAnnouncement = useCallback(() => setAnnouncement((current) => (current.text ? { text: "", id: current.id } : current)), []);

  useEffect(() => {
    if (!focusComment) return;
    document.getElementById(`commentaire-${focusComment}`)?.focus();
  }, [focusComment, comments]);

  const setDraft = useCallback((key: string) => (value: string) => setDrafts((current) => (current[key] === value ? current : { ...current, [key]: value })), []);
  const rootDraftSetter = setDraft(ROOT);

  const published = (comment: Comment, isReply: boolean) => {
    setComments((current) => mergeComments(current, [comment]));
    setAnnouncement((current) => ({ text: isReply ? "Votre réponse est publiée." : "Votre commentaire est publié.", id: current.id + 1 }));
    if (isReply) {
      setOpenReply(null);
      setFocusComment(comment.id); // le focus va à la nouvelle réponse
    }
  };

  const closeReply = (commentId: string) => {
    setOpenReply(null);
    replyButtons.current.get(commentId)?.focus(); // retour sur « Répondre »
  };

  const member = account.kind === "member" || (wasMember && account.kind === "anonymous");
  const notice =
    pollState === "off" ? (
      <p className={styles.note}>Les commentaires des autres membres apparaissent après un rechargement de la page. Les vôtres s’affichent tout de suite.</p>
    ) : pollState === "interrupted" ? (
      <p className={styles.note} role="status">La mise à jour automatique est momentanément interrompue ; nouvelle tentative en cours.</p>
    ) : null;

  return (
    <CommentList
      comments={comments}
      footer={
        <div className={styles.participation}>
          <ChalkRule />
          <p aria-live="polite" className={styles.announcement} role="status">{announcement.text}</p>
          {member ? (
            <CommentForm
              action={publishAction}
              fieldId="commentaire-racine"
              label="Votre commentaire"
              loginHref={loginHref}
              onPublished={(comment) => published(comment, false)}
              onStart={clearAnnouncement}
              onValueChange={rootDraftSetter}
              parentId={null}
              submitLabel="Publier"
              topicId={topicId}
              value={drafts[ROOT] ?? ""}
            />
          ) : account.kind === "anonymous" ? (
            <div className={styles.invitation}>
              <p>Connectez-vous pour participer.</p>
              <Link className={styles.link} href={loginHref}>Se connecter</Link>
            </div>
          ) : (
            <p className={styles.note}>Compte momentanément indisponible : la publication est impossible pour l’instant.</p>
          )}
        </div>
      }
      notice={notice}
      renderExtras={
        member
          ? (comment) => {
              const open = openReply === comment.id;
              const formId = `reponse-${comment.id}`;
              return (
                <>
                  <ChalkButton
                    aria-controls={open ? `${formId}-champ` : undefined}
                    aria-expanded={open}
                    aria-label={`Répondre à ${comment.author.displayName}`}
                    onClick={() => (open ? closeReply(comment.id) : setOpenReply(comment.id))}
                    ref={(node) => {
                      if (node) replyButtons.current.set(comment.id, node);
                      else replyButtons.current.delete(comment.id);
                    }}
                  >
                    Répondre
                  </ChalkButton>
                  {open ? (
                    <CommentForm
                      action={publishAction}
                      fieldId={`${formId}-champ`}
                      focusOnOpen
                      label={`Votre réponse à ${comment.author.displayName}`}
                      loginHref={loginHref}
                      onCancel={() => closeReply(comment.id)}
                      onPublished={(created) => published(created, true)}
                      onStart={clearAnnouncement}
                      onValueChange={setDraft(comment.id)}
                      parentId={comment.id}
                      submitLabel="Publier la réponse"
                      topicId={topicId}
                      value={drafts[comment.id] ?? ""}
                    />
                  ) : null}
                </>
              );
            }
          : undefined
      }
    />
  );
}
