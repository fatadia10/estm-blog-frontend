import type { Category, Comment, Topic } from "@/domain/blog";
import { parseCategories, parseCommentList, parseTopic, parseTopicList } from "./topic-mapper";
import { TopicServiceError } from "./topic-service-error";

export const TOPIC_LIST_LIMIT = 20;
const REQUEST_TIMEOUT_MS = 8000;

export interface TopicRepository {
  listCategories(): Promise<Category[]>;
  listTopics(): Promise<Topic[]>;
  /** `undefined` seulement si le service répond 404 pour ce sujet. */
  findTopic(id: string): Promise<Topic | undefined>;
  listComments(topicId: string): Promise<Comment[]>;
}

type RepositoryOptions = {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

type JsonResult = { status: "ok"; data: unknown } | { status: "not-found" };

/** Lecture publique uniquement : requêtes GET, sans clé, sans jeton, sans cookie. */
export function createHttpTopicRepository(options: RepositoryOptions): TopicRepository {
  const { fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  async function getJson(path: string): Promise<JsonResult> {
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new TopicServiceError("unavailable", "Le service est injoignable.");
    }
    if (response.status === 404) return { status: "not-found" };
    if (!response.ok) throw new TopicServiceError("unavailable", `Le service a répondu ${response.status}.`);
    try {
      return { status: "ok", data: await response.json() };
    } catch {
      throw new TopicServiceError("invalid-response", "La réponse du service n'est pas du JSON valide.");
    }
  }

  async function getData(path: string): Promise<unknown> {
    const result = await getJson(path);
    if (result.status === "not-found") throw new TopicServiceError("unavailable", "Ressource absente du service.");
    return result.data;
  }

  return {
    async listCategories() {
      return parseCategories(await getData("/api/v1/categories"));
    },
    async listTopics() {
      return parseTopicList(await getData(`/api/v1/topics?limit=${TOPIC_LIST_LIMIT}`));
    },
    async findTopic(id) {
      const result = await getJson(`/api/v1/topics/${encodeURIComponent(id)}`);
      return result.status === "not-found" ? undefined : parseTopic(result.data);
    },
    async listComments(topicId) {
      return parseCommentList(await getData(`/api/v1/topics/${encodeURIComponent(topicId)}/comments`));
    },
  };
}
