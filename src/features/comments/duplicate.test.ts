import { describe, expect, it } from "vitest";
import type { Comment } from "@/domain/blog";
import { findPublishedDuplicate } from "./duplicate";

const make = (overrides: Partial<Comment>): Comment => ({ id: "1", topicId: "25", author: { id: "101", displayName: "A" }, body: "Texte", parentId: null, publishedAt: "2027-01-01T10:00:05Z", ...overrides });
const sentAtMs = Date.parse("2027-01-01T10:00:00Z");
const knownIds: ReadonlySet<string> = new Set();

describe("findPublishedDuplicate", () => {
  it("retrouve un commentaire de même auteur, même texte, créé après l'envoi", () => {
    expect(findPublishedDuplicate([make({})], { authorId: "101", body: " Texte ", sentAtMs, knownIds })?.id).toBe("1");
  });

  it("ignore un autre auteur, un autre texte, un autre parent ou un commentaire ancien", () => {
    const wanted = { authorId: "101", body: "Texte", sentAtMs, knownIds };
    expect(findPublishedDuplicate([make({ author: { id: "102", displayName: "B" } })], wanted)).toBeUndefined();
    expect(findPublishedDuplicate([make({ body: "Autre" })], wanted)).toBeUndefined();
    expect(findPublishedDuplicate([make({ parentId: "3" })], wanted)).toBeUndefined();
    expect(findPublishedDuplicate([make({ publishedAt: "2027-01-01T09:00:00Z" })], wanted)).toBeUndefined();
  });

  it("tient compte du parent d'une réponse", () => {
    expect(findPublishedDuplicate([make({ parentId: "3" })], { authorId: "101", body: "Texte", sentAtMs, knownIds, parentId: 3 })?.id).toBe("1");
  });

  it("ignore un commentaire dont l'identifiant était déjà dans le fil connu, même récent", () => {
    expect(findPublishedDuplicate([make({})], { authorId: "101", body: "Texte", sentAtMs, knownIds: new Set(["1"]) })).toBeUndefined();
  });

  it("la marge d'horloge est de quelques secondes : 10 s avant l'envoi = ancien, 3 s avant = toléré", () => {
    const wanted = { authorId: "101", body: "Texte", sentAtMs, knownIds };
    expect(findPublishedDuplicate([make({ publishedAt: "2027-01-01T09:59:50Z" })], wanted)).toBeUndefined();
    expect(findPublishedDuplicate([make({ publishedAt: "2027-01-01T09:59:57Z" })], wanted)?.id).toBe("1");
  });
});
