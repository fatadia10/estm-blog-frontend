import type { Comment } from "@/domain/blog";
import { parseComment, parseCommentList } from "@/features/topics/topic-mapper";

const REQUEST_TIMEOUT_MS = 8000;

type ClientOptions = { baseUrl: string; fetchImpl?: typeof fetch; timeoutMs?: number };

export type PublishOutcome =
  | { status: "created"; comment: Comment }
  | { status: "unauthorized" }
  | { status: "forbidden" }
  | { status: "not-found" }
  | { status: "invalid" }
  | { status: "rate-limited" }
  /** Délai dépassé, coupure ou erreur 5xx : le commentaire a peut-être été enregistré. Jamais de renvoi automatique. */
  | { status: "uncertain" };

export interface CommentPublisher {
  publish(input: { topicId: string; body: string; parentId?: number; token: string }): Promise<PublishOutcome>;
}

/**
 * Publication : `Authorization: Bearer <jeton du membre>` et rien d'autre. Le corps ne contient ni auteur ni clé :
 * le service déduit l'auteur de la session. Rien n'est journalisé (ni texte, ni jeton).
 */
export function createCommentPublisher(options: ClientOptions): CommentPublisher {
  const { fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  return {
    async publish({ topicId, body, parentId, token }) {
      const payload: { body: string; parent_id?: number } = { body };
      if (parentId !== undefined) payload.parent_id = parentId;
      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl}/api/v1/topics/${encodeURIComponent(topicId)}/comments`, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
          cache: "no-store",
          credentials: "omit",
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        return { status: "uncertain" };
      }
      if (response.status === 201) {
        try {
          return { status: "created", comment: parseComment(await response.json()) };
        } catch {
          return { status: "uncertain" };
        }
      }
      if (response.status === 401) return { status: "unauthorized" };
      if (response.status === 403) return { status: "forbidden" };
      if (response.status === 404) return { status: "not-found" };
      if (response.status === 400 || response.status === 413 || response.status === 422) return { status: "invalid" };
      if (response.status === 429) return { status: "rate-limited" };
      return { status: "uncertain" };
    },
  };
}

export type FeedResult =
  | { status: "ok"; comments: Comment[] }
  | { status: "not-found" }
  | { status: "unavailable" };

const KEY_PATTERN = /^[\x21-\x7e]{1,512}$/;

/** Une clé absente, vide ou mal formée (espace, retour à la ligne) n'est pas utilisée : la lecture se fait alors sans en-tête (lecture publique). */
export function isUsableApiKey(value: string | undefined): value is string {
  return typeof value === "string" && KEY_PATTERN.test(value);
}

export interface CommentFeed {
  read(topicId: string): Promise<FeedResult>;
}

/**
 * Relecture des commentaires d'un sujet. Avec une clé utilisable : `Authorization: ApiKey <clé>` seul (jamais avec un
 * jeton de membre, jamais en plus d'un autre en-tête d'authentification). Clé absente, vide ou refusée (401 ou 403) :
 * lecture publique, SANS aucun en-tête d'authentification, comme la lecture initiale de la page (le contrat rend cette
 * lecture publique). Ne renvoie que des commentaires déjà réduits aux champs publics.
 * `onKeyRefused` prévient l'appelant que la clé n'est pas acceptée.
 */
export function createCommentFeed(options: ClientOptions & { feedKey: string | undefined; onKeyRefused?: () => void }): CommentFeed {
  const { fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS, feedKey, onKeyRefused } = options;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  async function get(topicId: string, authorization: string | undefined): Promise<Response | undefined> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (authorization) headers.Authorization = authorization;
    try {
      return await fetchImpl(`${baseUrl}/api/v1/topics/${encodeURIComponent(topicId)}/comments`, {
        method: "GET",
        headers,
        cache: "no-store",
        credentials: "omit",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return undefined;
    }
  }

  return {
    async read(topicId) {
      let response = await get(topicId, isUsableApiKey(feedKey) ? `ApiKey ${feedKey}` : undefined);
      if (response && isUsableApiKey(feedKey) && (response.status === 401 || response.status === 403)) {
        onKeyRefused?.();
        response = await get(topicId, undefined); // repli : lecture publique, sans en-tête
      }
      if (!response) return { status: "unavailable" };
      if (response.status === 404) return { status: "not-found" };
      if (!response.ok) return { status: "unavailable" };
      try {
        return { status: "ok", comments: parseCommentList(await response.json()) };
      } catch {
        return { status: "unavailable" };
      }
    },
  };
}
