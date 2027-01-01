import { describe, expect, it } from "vitest";
import type { Comment } from "@/domain/blog";
import { mergeComments } from "./merge-comments";

const make = (id: string, body = "t"): Comment => ({ id, topicId: "25", author: { id: "1", displayName: "A" }, body, parentId: null, publishedAt: "2027-01-01T10:00:00Z" });

describe("mergeComments", () => {
  it("ajoute les nouveaux commentaires sans doublon", () => {
    const merged = mergeComments([make("1"), make("2")], [make("2"), make("3")]);
    expect(merged.map((comment) => comment.id).sort()).toEqual(["1", "2", "3"]);
  });

  it("garde la même liste quand rien ne change (pas de rendu inutile)", () => {
    const current = [make("1"), make("2")];
    expect(mergeComments(current, [current[0], current[1]])).toBe(current);
    expect(mergeComments(current, [])).toBe(current);
  });

  it("garde un commentaire publié localement que la relecture ne contient pas encore", () => {
    expect(mergeComments([make("1"), make("9")], [make("1")]).map((comment) => comment.id)).toContain("9");
  });
});
