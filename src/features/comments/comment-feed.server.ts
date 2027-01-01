import { resolveApiBaseUrl } from "@/features/api-base-url";
import { createCommentFeed, isUsableApiKey, type FeedResult } from "./comment-client";

// Module serveur uniquement : la clé ne doit jamais atteindre le navigateur. Le paquet `server-only` n'est pas
// installé (aucune dépendance ajoutée) ; ce contrôle équivalent fait échouer tout import côté navigateur.
if (typeof window !== "undefined") throw new Error("comment-feed.server ne doit être importé que côté serveur.");

/** Durée de conservation en mémoire d'une lecture (les données sont publiques et identiques pour tous les visiteurs). */
export const FEED_CACHE_TTL_MS = 8_000;
/**
 * Réglage facultatif (millisecondes, de 0 à 10 000) : sert aux tests de bout en bout, qui ne peuvent pas attendre 8 s
 * entre deux lectures. Toute autre valeur, ou l'absence de réglage, donne les 8 s ci-dessus.
 */
function cacheTtlMs(): number {
  const raw = process.env.ESTM_BLOG_FEED_CACHE_MS;
  return raw !== undefined && /^\d{1,5}$/.test(raw) && Number(raw) <= 10_000 ? Number(raw) : FEED_CACHE_TTL_MS;
}
/** Nombre maximal de sujets gardés en mémoire (borne la mémoire, même si des identifiants variés sont demandés). */
export const FEED_CACHE_MAX_ENTRIES = 200;

/** Lecture de la variable serveur ESTM_BLOG_API_KEY. Jamais exportée, jamais journalisée, jamais renvoyée. */
function readConfiguredKey(): string | undefined {
  const value = process.env.ESTM_BLOG_API_KEY?.trim();
  return isUsableApiKey(value) ? value : undefined;
}

/** Vrai si la mise à jour automatique est possible : il suffit que l'adresse du service soit configurée (la clé est facultative). */
export function isLiveUpdateConfigured(): boolean {
  return resolveApiBaseUrl() !== undefined;
}

type Entry = { expiresAt: number; result: FeedResult };

// Mémoire du processus, un seul jeu de données public pour tous : aucune clé, aucune session, aucune donnée privée.
// On ne garde que les résultats « ok » et « introuvable » ; une panne n'est jamais mémorisée.
const cache = new Map<string, Entry>();
// Une seule requête sortante à la fois par sujet, même si plusieurs visiteurs arrivent ensemble.
const inFlight = new Map<string, Promise<FeedResult>>();

function purge(now: number) {
  for (const [topicId, entry] of cache) if (entry.expiresAt <= now) cache.delete(topicId);
  // Au-delà de la borne, on retire les plus anciennes entrées (l'ordre d'insertion d'une Map est l'ordre d'arrivée).
  while (cache.size > FEED_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/**
 * Commentaires d'un sujet, pour la mise à jour automatique. Le numéro doit déjà être validé par l'appelant.
 * Avec la clé côté serveur si elle est utilisable ; absente, vide ou refusée (401 ou 403), lecture publique sans en-tête.
 * Une clé refusée est réessayée à chaque lecture (au plus une par fenêtre de cache et par sujet) : un oubli réparé est repris seul.
 * Résultat gardé 8 s et partagé entre visiteurs ; requêtes simultanées regroupées.
 */
export function readCommentsWithKey(topicId: string, now: () => number = Date.now): Promise<FeedResult> {
  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl) return Promise.resolve({ status: "unavailable" });
  const current = now();
  purge(current);
  const cached = cache.get(topicId);
  if (cached) return Promise.resolve(cached.result);
  const running = inFlight.get(topicId);
  if (running) return running;

  const request = createCommentFeed({ baseUrl, feedKey: readConfiguredKey() })
    .read(topicId)
    .then((result) => {
      if (result.status === "ok" || result.status === "not-found") {
        if (cacheTtlMs() > 0) cache.set(topicId, { expiresAt: now() + cacheTtlMs(), result });
        purge(now());
      }
      return result;
    })
    .finally(() => inFlight.delete(topicId));
  inFlight.set(topicId, request);
  return request;
}
