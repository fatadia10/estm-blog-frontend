import { describe, expect, it } from "vitest";
import { parseComment, parseCommentList } from "./topic-mapper";
import { TopicServiceError } from "./topic-service-error";

const apiComment = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  topic_id: 1,
  parent_id: null,
  body: "Texte synthétique.",
  author: { id: 2, username: "identifiant-technique-secret", display_name: "Auteur Synthétique" },
  created_at: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("parent_id des commentaires", () => {
  it("garde un parent_id valide", () => {
    expect(parseComment(apiComment({ parent_id: 5 })).parentId).toBe("5");
  });

  it.each([[null], [undefined], ["abc"], [0], [-3], [1.5], [{}]])("lit le commentaire comme racine quand parent_id vaut %j", (parentId) => {
    expect(parseComment(apiComment({ parent_id: parentId })).parentId).toBeNull();
  });

  it("rejette toujours un commentaire dont un champ obligatoire est invalide", () => {
    expect(() => parseCommentList([apiComment({ id: "x" })])).toThrow(TopicServiceError);
  });

  it("ne transmet jamais le username de l'auteur", () => {
    expect(JSON.stringify(parseComment(apiComment()))).not.toContain("identifiant-technique-secret");
  });
});
