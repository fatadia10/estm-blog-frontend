import { connection } from "next/server";
import { readCommentsWithKey } from "@/features/comments/comment-feed.server";
import { clientAddress, createRateLimiter } from "@/features/comments/rate-limit.server";
import { parseTopicId } from "@/features/topics/topic-service";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

/** 30 lectures par minute et par adresse : le rythme normal est de 4 par minute. */
const limiter = createRateLimiter({ limit: 30, windowMs: 60_000, maxEntries: 5_000 });

/**
 * Nouveaux commentaires d'un sujet pour la mise à jour automatique. Le navigateur n'appelle que ce site : la clé
 * éventuelle est lue côté serveur et seuls les champs publics déjà validés sont renvoyés (ni clé, ni courriel, ni
 * identifiant technique). Les données sont publiques : le cache serveur de quelques secondes est commun à tous ;
 * la réponse au navigateur reste `no-store`.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection(); // jamais prérendu ni mis en cache partagé
  const topicId = parseTopicId((await context.params).id);
  if (!topicId) return Response.json({ status: "not-found" }, { status: 404, headers: HEADERS });
  const decision = limiter.check(clientAddress(request.headers));
  if (!decision.allowed) {
    return Response.json({ status: "rate-limited" }, { status: 429, headers: { ...HEADERS, "Retry-After": String(decision.retryAfterSeconds) } });
  }
  return Response.json(await readCommentsWithKey(topicId), { headers: HEADERS });
}
