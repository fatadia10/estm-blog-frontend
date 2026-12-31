import { describe, expect, it } from "vitest";
import type { Comment } from "@/domain/blog";
import { buildCommentThread } from "./comment-thread";

const make = (id: string, parentId: string | null, publishedAt = `2026-12-01T10:${id.padStart(2, "0")}:00Z`, name = `Membre ${id}`): Comment => ({
  id,
  topicId: "1",
  author: { id: `a${id}`, displayName: name },
  body: `Texte ${id}`,
  parentId,
  publishedAt,
});

const summary = (comments: Comment[]) => buildCommentThread(comments).map((entry) => [entry.comment.id, entry.level, entry.replyTo]);

describe("buildCommentThread", () => {
  it("place chaque réponse sous son parent, en profondeur, dans l'ordre de publication", () => {
    const comments = [make("6", null), make("5", "1"), make("2", "1"), make("1", null, "2026-12-01T09:00:00Z"), make("3", "2"), make("4", "3")];
    expect(buildCommentThread(comments).map((entry) => entry.comment.id)).toEqual(["1", "2", "3", "4", "5", "6"]);
  });

  it("nomme l'auteur du vrai parent et plafonne le décalage au niveau des réponses", () => {
    const comments = [make("1", null), make("2", "1"), make("3", "2"), make("4", "3")];
    expect(summary(comments)).toEqual([
      ["1", 0, null],
      ["2", 1, "Membre 1"],
      ["3", 1, "Membre 2"],
      ["4", 1, "Membre 3"],
    ]);
  });

  it("affiche à plat un parent inconnu, une auto-référence et un cycle, sans boucle ni perte", () => {
    const comments = [make("1", "999"), make("2", "2"), make("3", "4"), make("4", "3")];
    const entries = buildCommentThread(comments);
    expect(entries.map((entry) => entry.comment.id).sort()).toEqual(["1", "2", "3", "4"]);
    expect(entries.filter((entry) => entry.level === 0).length).toBeGreaterThanOrEqual(3);
    expect(entries.find((entry) => entry.comment.id === "1")?.replyTo).toBeNull();
  });

  it("ne sature pas la pile sur une très longue chaîne de réponses", () => {
    const chain = Array.from({ length: 5000 }, (_, index) => make(String(index + 1), index === 0 ? null : String(index)));
    expect(buildCommentThread(chain)).toHaveLength(5000);
  });

  it("renvoie une liste vide sans commentaire", () => {
    expect(buildCommentThread([])).toEqual([]);
  });
});
