import type { Comment } from "@/domain/blog";

export type CommentErrorKind =
  | "empty-or-long"
  | "session-expired"
  | "forbidden-account"
  | "not-found"
  | "parent-unavailable"
  | "rejected"
  | "rate-limited"
  | "uncertain"
  | "forbidden-origin";

/** État renvoyé au navigateur par l'action de publication. Aucun jeton, aucune clé : le commentaire créé est déjà réduit aux champs publics. */
export type CommentFormState =
  | { status: "idle" }
  | { status: "success"; nonce: string; comment: Comment }
  | { status: "error"; nonce: string; kind: CommentErrorKind; message: string; draft: string };

export const INITIAL_COMMENT_STATE: CommentFormState = { status: "idle" };

export const COMMENT_MESSAGES: Record<Exclude<CommentErrorKind, "empty-or-long">, string> = {
  "session-expired": "Votre session a expiré. Reconnectez-vous pour publier : votre texte est conservé.",
  "forbidden-account": "Ce compte n’a pas le droit de publier ici. Votre texte est conservé.",
  "not-found": "Ce sujet n’est plus disponible. Votre texte est conservé.",
  "parent-unavailable": "Le commentaire auquel vous répondez n’est plus disponible. Votre texte est conservé.",
  rejected: "Le service a refusé ce texte. Vérifiez sa longueur (1 à 5000 caractères). Votre texte est conservé.",
  "rate-limited": "Trop de publications d’affilée. Patientez un moment puis réessayez : votre texte est conservé.",
  uncertain: "Nous ne savons pas si votre commentaire est publié. Vérifiez la liste puis réessayez : votre texte est conservé.",
  "forbidden-origin": "Cette demande a été refusée. Rechargez la page puis réessayez : votre texte est conservé.",
};
