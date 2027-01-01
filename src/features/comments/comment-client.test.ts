import { describe, expect, it, vi } from "vitest";
import { createCommentFeed, createCommentPublisher, isUsableApiKey } from "./comment-client";
import { FAKE_KEY, FAKE_TOKEN } from "../../../tests/support/fake-credentials.mjs";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const created = { id: 7, topic_id: 25, parent_id: 3, body: "Texte", author: { id: 101, username: "technique-secret", display_name: "Membre" }, created_at: "2027-01-01T10:00:00Z" };

function mock(respond: () => Response | Promise<Response>) {
  const fetchImpl = vi.fn(async (...args: [unknown, RequestInit?]) => { void args; return respond(); });
  return { fetchImpl, typed: fetchImpl as unknown as typeof fetch };
}
const init = (fetchImpl: ReturnType<typeof mock>["fetchImpl"]) => fetchImpl.mock.calls[0][1] as RequestInit;
const headersOf = (fetchImpl: ReturnType<typeof mock>["fetchImpl"]) => init(fetchImpl).headers as Record<string, string>;

describe("createCommentPublisher", () => {
  it("publie avec le seul jeton du membre : un seul Authorization Bearer, aucune clé, aucun champ d'auteur", async () => {
    const { fetchImpl, typed } = mock(() => json(201, created));
    const outcome = await createCommentPublisher({ baseUrl: "http://service.invalid/", fetchImpl: typed }).publish({ topicId: "25", body: "Texte", parentId: 3, token: FAKE_TOKEN });
    expect(outcome.status).toBe("created");
    expect(JSON.stringify(outcome)).not.toContain("technique-secret");
    expect(fetchImpl.mock.calls[0][0]).toBe("http://service.invalid/api/v1/topics/25/comments");
    expect(init(fetchImpl).method).toBe("POST");
    const headers = headersOf(fetchImpl);
    expect(headers.Authorization).toBe("Bearer jeton-factice");
    expect(Object.keys(headers).map((name) => name.toLowerCase()).sort()).toEqual(["accept", "authorization", "content-type"]);
    expect(Object.values(headers).join(" ")).not.toMatch(/ApiKey|cle-/);
    expect(JSON.parse(init(fetchImpl).body as string)).toEqual({ body: "Texte", parent_id: 3 });
  });

  it("n'envoie pas parent_id pour un commentaire racine", async () => {
    const { fetchImpl, typed } = mock(() => json(201, { ...created, parent_id: null }));
    await createCommentPublisher({ baseUrl: "http://service.invalid", fetchImpl: typed }).publish({ topicId: "25", body: "Texte", token: "t" });
    expect(JSON.parse(init(fetchImpl).body as string)).toEqual({ body: "Texte" });
  });

  it.each([
    [401, "unauthorized"], [403, "forbidden"], [404, "not-found"], [422, "invalid"], [413, "invalid"], [429, "rate-limited"], [500, "uncertain"], [503, "uncertain"],
  ])("traduit %i en %s", async (status, expected) => {
    const { typed } = mock(() => json(status, { error: { message: "texte du service non repris" } }));
    expect((await createCommentPublisher({ baseUrl: "http://service.invalid", fetchImpl: typed }).publish({ topicId: "25", body: "x", token: "t" })).status).toBe(expected);
  });

  it("traite une coupure ou un 201 illisible comme incertain, sans renvoi", async () => {
    const down = mock(() => { throw new TypeError("coupé"); });
    expect((await createCommentPublisher({ baseUrl: "http://service.invalid", fetchImpl: down.typed }).publish({ topicId: "25", body: "x", token: "t" })).status).toBe("uncertain");
    expect(down.fetchImpl).toHaveBeenCalledTimes(1);
    const broken = mock(() => new Response("pas du json", { status: 201 }));
    expect((await createCommentPublisher({ baseUrl: "http://service.invalid", fetchImpl: broken.typed }).publish({ topicId: "25", body: "x", token: "t" })).status).toBe("uncertain");
  });
});

describe("createCommentFeed", () => {
  const list = [created];
  const service = "http://service.invalid";

  it("avec une clé utilisable : ApiKey seul, sans jeton de membre ni x-api-key", async () => {
    const { fetchImpl, typed } = mock(() => json(200, list));
    const result = await createCommentFeed({ baseUrl: service, feedKey: FAKE_KEY, fetchImpl: typed }).read("25");
    expect(result.status).toBe("ok");
    expect(JSON.stringify(result)).not.toContain("technique-secret");
    expect(JSON.stringify(result)).not.toContain(FAKE_KEY);
    expect(init(fetchImpl).method).toBe("GET");
    const headers = headersOf(fetchImpl);
    expect(headers.Authorization).toBe(`ApiKey ${FAKE_KEY}`);
    expect(Object.keys(headers).map((name) => name.toLowerCase()).sort()).toEqual(["accept", "authorization"]);
    expect(headers.Authorization).not.toContain("Bearer");
  });

  it.each([undefined, "", "   ", "avec espace", "retour\nligne", "x".repeat(513)])("clé absente ou inutilisable (%j) : lecture publique, AUCUN en-tête d'authentification", async (feedKey) => {
    const { fetchImpl, typed } = mock(() => json(200, list));
    expect((await createCommentFeed({ baseUrl: service, feedKey, fetchImpl: typed }).read("25")).status).toBe("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(Object.keys(headersOf(fetchImpl)).map((name) => name.toLowerCase())).toEqual(["accept"]);
    expect(isUsableApiKey(feedKey)).toBe(false);
  });

  it.each([401, 403])("clé refusée (%i) : prévient l'appelant puis relit SANS en-tête, jamais avec la clé et un autre schéma ensemble", async (status) => {
    const seen: Array<Record<string, string>> = [];
    const typed = (async (_url: unknown, options?: RequestInit) => {
      seen.push({ ...(options?.headers as Record<string, string>) });
      return seen.length === 1 ? json(status, {}) : json(200, list);
    }) as unknown as typeof fetch;
    const onKeyRefused = vi.fn();
    const result = await createCommentFeed({ baseUrl: service, feedKey: FAKE_KEY, fetchImpl: typed, onKeyRefused }).read("25");
    expect(result.status).toBe("ok");
    expect(onKeyRefused).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(2);
    expect(seen[0].Authorization).toBe(`ApiKey ${FAKE_KEY}`);
    expect(Object.keys(seen[1]).map((name) => name.toLowerCase())).toEqual(["accept"]);
  });

  it("clé refusée puis service en panne : indisponible, sans boucle", async () => {
    const { fetchImpl, typed } = mock(() => json(401, {}));
    expect((await createCommentFeed({ baseUrl: service, feedKey: FAKE_KEY, fetchImpl: typed }).read("25")).status).toBe("unavailable");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it.each([[404, "not-found"], [500, "unavailable"]])("traduit %i en %s", async (status, expected) => {
    const { typed } = mock(() => json(status, {}));
    expect((await createCommentFeed({ baseUrl: service, feedKey: "cle", fetchImpl: typed }).read("25")).status).toBe(expected);
  });

  it("coupure ou réponse invalide : indisponible", async () => {
    expect((await createCommentFeed({ baseUrl: service, feedKey: "k", fetchImpl: mock(() => { throw new Error("x"); }).typed }).read("25")).status).toBe("unavailable");
    expect((await createCommentFeed({ baseUrl: service, feedKey: "k", fetchImpl: mock(() => json(200, { pas: "une liste" })).typed }).read("25")).status).toBe("unavailable");
  });
});
