import { describe, expect, it, vi } from "vitest";
import { createHttpTopicRepository, TOPIC_LIST_LIMIT } from "./topic-repository";
import { TopicServiceError } from "./topic-service-error";
import { categories as demoCategories } from "@/data/demo-content";

// Réponses synthétiques : aucune donnée réelle.
const apiCategories = demoCategories.map((category, index) => ({
  id: index + 1,
  code: category.code,
  name: category.name,
  color_hex: category.color,
  sort_order: index,
}));
const apiAuthor = { id: 5, username: "identifiant-technique-secret", display_name: "Auteur Synthétique" };
const apiTopic = (id: number, createdAt: string, extra: object = {}) => ({
  id,
  title: `Sujet ${id}`,
  body: `Texte complet du sujet ${id}.`,
  category: apiCategories[0],
  author: apiAuthor,
  created_at: createdAt,
  updated_at: createdAt,
  ...extra,
});
const apiComment = (id: number, parentId: number | null = null) => ({
  id,
  topic_id: 1,
  parent_id: parentId,
  body: `Commentaire ${id}`,
  author: apiAuthor,
  created_at: "2026-12-01T10:00:00Z",
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const repositoryWith = (handler: (url: string, init?: RequestInit) => Response | Promise<Response>) => {
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init));
  return { fetchImpl, repository: createHttpTopicRepository({ baseUrl: "https://service.test/", fetchImpl: fetchImpl as unknown as typeof fetch }) };
};

describe("createHttpTopicRepository", () => {
  it("L1-01 liste au plus 20 sujets, du plus récent au plus ancien, avec résumé", async () => {
    const { repository, fetchImpl } = repositoryWith(() =>
      json({
        items: [
          apiTopic(1, "2026-12-01T10:00:00Z"),
          apiTopic(3, "2026-12-03T10:00:00Z", { body: `${"mot ".repeat(80)}fin` }),
          apiTopic(2, "2026-12-02T10:00:00Z"),
        ],
        offset: 0,
        limit: 20,
      }),
    );
    const topics = await repository.listTopics();

    expect(topics.map((topic) => topic.id)).toEqual(["3", "2", "1"]);
    expect(topics[0].excerpt.length).toBeLessThanOrEqual(161);
    expect(topics[0].excerpt.endsWith("…")).toBe(true);
    expect(topics[0].body).toContain("fin");
    expect(topics[1].excerpt).toBe("Texte complet du sujet 2.");
    expect(String(fetchImpl.mock.calls[0][0])).toBe(`https://service.test/api/v1/topics?limit=${TOPIC_LIST_LIMIT}`);
  });

  it("L1-02 retourne le détail d'un sujet", async () => {
    const { repository } = repositoryWith(() => json(apiTopic(7, "2026-12-01T10:00:00Z")));
    await expect(repository.findTopic("7")).resolves.toMatchObject({ id: "7", title: "Sujet 7", body: "Texte complet du sujet 7.", author: { displayName: "Auteur Synthétique" } });
  });

  it("L1-03 liste les commentaires à plat avec leur auteur, ou aucun", async () => {
    const { repository } = repositoryWith((url) => json(url.endsWith("/1/comments") ? [apiComment(1), apiComment(2, 1)] : []));
    const comments = await repository.listComments("1");
    expect(comments.map((comment) => [comment.id, comment.parentId, comment.author.displayName])).toEqual([
      ["1", null, "Auteur Synthétique"],
      ["2", "1", "Auteur Synthétique"],
    ]);
    await expect(repository.listComments("2")).resolves.toEqual([]);
  });

  it("L1-04 un 404 du service donne un sujet absent, pas une erreur", async () => {
    const { repository } = repositoryWith(() => json({ error: { code: "TOPIC_NOT_FOUND", message: "absent", details: null } }, 404));
    await expect(repository.findTopic("999999")).resolves.toBeUndefined();
  });

  it("L1-05 reconnaît les huit catégories avec nom et couleur", async () => {
    const { repository } = repositoryWith(() => json(apiCategories));
    const categories = await repository.listCategories();
    expect(categories).toHaveLength(8);
    expect(categories.map((category) => category.name)).toEqual(demoCategories.map((category) => category.name));
    expect(categories.every((category) => /^#[0-9a-f]{6}$/i.test(category.color))).toBe(true);
  });

  it("L1-06 ne transmet jamais le username de l'auteur", async () => {
    const { repository } = repositoryWith((url) => (url.includes("/comments") ? json([apiComment(1)]) : json({ items: [apiTopic(1, "2026-12-01T10:00:00Z")] })));
    const serialized = JSON.stringify([await repository.listTopics(), await repository.listComments("1")]);
    expect(serialized).not.toContain("identifiant-technique-secret");
    expect(serialized).not.toContain("username");
  });

  it.each([
    ["service injoignable", () => Promise.reject(new TypeError("fetch failed"))],
    ["erreur 503", () => json({ error: { code: "X", message: "x" } }, 503)],
    ["erreur 500", () => json({}, 500)],
  ])("L1-07 %s : lève une erreur, sans données de repli", async (_label, handler) => {
    const { repository } = repositoryWith(handler);
    await expect(repository.listTopics()).rejects.toMatchObject({ name: "TopicServiceError", kind: "unavailable" });
    await expect(repository.findTopic("1")).rejects.toBeInstanceOf(TopicServiceError);
    await expect(repository.listCategories()).rejects.toBeInstanceOf(TopicServiceError);
    await expect(repository.listComments("1")).rejects.toBeInstanceOf(TopicServiceError);
  });

  it("L1-08 une liste vide du service reste une liste vide", async () => {
    const { repository } = repositoryWith(() => json({ items: [], offset: 0, limit: 20 }));
    await expect(repository.listTopics()).resolves.toEqual([]);
  });

  it("L1-10 ne réinjecte pas un contenu marqué masqué", async () => {
    const { repository } = repositoryWith(() => json({ items: [apiTopic(1, "2026-12-01T10:00:00Z", { is_hidden: true }), apiTopic(2, "2026-12-02T10:00:00Z")] }));
    expect((await repository.listTopics()).map((topic) => topic.id)).toEqual(["2"]);
  });

  it("rejette une réponse inattendue plutôt que d'afficher des données partielles", async () => {
    const bad = [
      { items: [{ ...apiTopic(1, "2026-12-01T10:00:00Z"), author: { id: 1 } }] },
      { items: [{ ...apiTopic(1, "2026-12-01T10:00:00Z"), category: { ...apiCategories[0], color_hex: "url(x)" } }] },
      { items: "pas une liste" },
      { items: [{ ...apiTopic(1, "2026-12-01T10:00:00Z"), created_at: "pas une date" }] },
    ];
    for (const payload of bad) {
      const { repository } = repositoryWith(() => json(payload));
      await expect(repository.listTopics()).rejects.toMatchObject({ kind: "invalid-response" });
    }
    const { repository } = repositoryWith(() => new Response("<html>", { status: 200 }));
    await expect(repository.listTopics()).rejects.toMatchObject({ kind: "invalid-response" });
  });

  it("L1-11 n'envoie que des GET publics, sans clé ni jeton ni cookie", async () => {
    const { repository, fetchImpl } = repositoryWith((url) => (url.includes("/categories") ? json([]) : url.includes("/comments") ? json([]) : url.includes("/topics/") ? json(apiTopic(1, "2026-12-01T10:00:00Z")) : json({ items: [] })));
    await repository.listCategories();
    await repository.listTopics();
    await repository.findTopic("1");
    await repository.listComments("1");
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    for (const [, init] of fetchImpl.mock.calls) {
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      expect(init?.credentials).toBeUndefined();
      expect(Object.keys(init?.headers ?? {})).toEqual(["Accept"]);
    }
  });
});
