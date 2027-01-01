"use server";

import { getTopicRepository, parseTopicId } from "@/features/topics/topic-service";
import { createCommentPublisher } from "./comment-client";
import { COMMENT_MESSAGES, type CommentErrorKind, type CommentFormState } from "./comment-state";
import { parseParentId, validateCommentBody } from "./comment-validation";
import { findPublishedDuplicate } from "./duplicate";
import { resolveApiBaseUrl } from "@/features/api-base-url";
import { endSession, getCurrentMember, isSameOriginMutation, readSessionToken } from "@/features/session/session";

/** Identifiants déjà publiés sur le sujet (lecture publique). Échec de lecture : ensemble vide, la règle de date reste. */
async function readKnownCommentIds(topicId: string): Promise<Set<string>> {
  try {
    return new Set((await getTopicRepository().listComments(topicId)).map((comment) => comment.id));
  } catch {
    return new Set();
  }
}

function failure(kind: CommentErrorKind, draft: string, message?: string): CommentFormState {
  const text = message ?? (kind === "empty-or-long" ? "" : COMMENT_MESSAGES[kind]);
  return { status: "error", nonce: crypto.randomUUID(), kind, message: text, draft };
}

/**
 * Publication d'un commentaire ou d'une réponse. L'auteur est le membre de la session : seul `Authorization: Bearer`
 * part vers le service, jamais la clé d'API, jamais un nom d'auteur. `topicId` est lié par le serveur à la page.
 * Le texte n'est jamais journalisé.
 */
export async function publishCommentAction(topicIdArgument: string, _previous: CommentFormState, formData: FormData): Promise<CommentFormState> {
  const rawBody = formData.get("body");
  const draft = typeof rawBody === "string" ? rawBody : "";
  if (!(await isSameOriginMutation())) return failure("forbidden-origin", draft);

  const checked = validateCommentBody(rawBody);
  if (checked.error) return failure("empty-or-long", draft, checked.error);
  const parent = parseParentId(formData.get("parent_id"));
  if (!parent.ok) return failure("parent-unavailable", draft);
  const topicId = parseTopicId(topicIdArgument);
  if (!topicId) return failure("not-found", draft);

  const token = await readSessionToken();
  const baseUrl = resolveApiBaseUrl();
  if (!token) return failure("session-expired", draft);
  if (!baseUrl) return failure("uncertain", draft);

  // Fil connu juste avant l'envoi : un commentaire déjà présent n'est jamais le résultat de cet envoi.
  const knownIds = await readKnownCommentIds(topicId);
  const sentAtMs = Date.now();
  const outcome = await createCommentPublisher({ baseUrl }).publish({ topicId, body: checked.body, parentId: parent.parentId, token });
  switch (outcome.status) {
    case "created":
      return { status: "success", nonce: crypto.randomUUID(), comment: outcome.comment };
    case "unauthorized":
      await endSession(); // la session n'est plus valable : le site repasse à l'état déconnecté
      return failure("session-expired", draft);
    case "forbidden":
      return failure("forbidden-account", draft);
    case "not-found":
      return failure(parent.parentId === undefined ? "not-found" : "parent-unavailable", draft);
    case "invalid":
      return failure(parent.parentId === undefined ? "rejected" : "parent-unavailable", draft);
    case "rate-limited":
      return failure("rate-limited", draft);
    default: {
      // Résultat incertain : on relit (lecture publique, sans identifiant) avant de conclure, sans jamais renvoyer.
      const current = await getCurrentMember();
      if (current.status === "member") {
        try {
          const comments = await getTopicRepository().listComments(topicId);
          const found = findPublishedDuplicate(comments, { authorId: current.member.id, body: checked.body, sentAtMs, knownIds, parentId: parent.parentId });
          if (found) return { status: "success", nonce: crypto.randomUUID(), comment: found };
        } catch {
          // lecture impossible : on reste sur « incertain »
        }
      }
      return failure("uncertain", draft);
    }
  }
}
