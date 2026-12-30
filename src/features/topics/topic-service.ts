import { createHttpTopicRepository, type TopicRepository } from "./topic-repository";
import { TopicServiceError } from "./topic-service-error";

/**
 * Point d'entrée serveur : l'adresse du service vient de ESTM_BLOG_API_URL,
 * variable serveur uniquement (jamais NEXT_PUBLIC_). Aucune clé n'est lue.
 */
export function getTopicRepository(): TopicRepository {
  const raw = process.env.ESTM_BLOG_API_URL?.trim();
  if (!raw) throw new TopicServiceError("unavailable", "ESTM_BLOG_API_URL n'est pas configurée.");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new TopicServiceError("unavailable", "ESTM_BLOG_API_URL n'est pas une adresse valide.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new TopicServiceError("unavailable", "ESTM_BLOG_API_URL doit être une adresse http(s).");
  }
  return createHttpTopicRepository({ baseUrl: url.toString() });
}

/** Un numéro de sujet valide est un entier positif ; sinon la page est introuvable. */
export function parseTopicId(value: string): string | undefined {
  if (!/^[1-9]\d{0,14}$/.test(value)) return undefined;
  return value;
}
