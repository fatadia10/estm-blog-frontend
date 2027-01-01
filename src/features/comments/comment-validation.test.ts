import { describe, expect, it } from "vitest";
import { COMMENT_MAX_LENGTH, countCharacters, parseParentId, validateCommentBody } from "./comment-validation";

describe("validateCommentBody", () => {
  it("accepte 1 à 5000 caractères et retire seulement les espaces de début et de fin", () => {
    expect(validateCommentBody("  Bonjour\n\nà tous  ")).toEqual({ body: "Bonjour\n\nà tous" });
    expect(validateCommentBody("x".repeat(COMMENT_MAX_LENGTH)).error).toBeUndefined();
  });

  it("refuse un texte vide, fait d'espaces ou absent", () => {
    for (const value of ["", "   \n\t ", null, undefined, 12, new File([], "x")]) expect(validateCommentBody(value).error, String(value)).toMatch(/Écrivez/);
  });

  it("refuse plus de 5000 caractères, en comptant les points de code (un émoji vaut 1)", () => {
    expect(validateCommentBody("x".repeat(COMMENT_MAX_LENGTH + 1)).error).toMatch(/trop long/);
    expect(validateCommentBody("😀".repeat(COMMENT_MAX_LENGTH)).error).toBeUndefined();
    expect(countCharacters("😀é")).toBe(2);
  });
});

describe("parseParentId", () => {
  it("accepte l'absence de parent et un entier strictement positif", () => {
    expect(parseParentId(null)).toEqual({ ok: true, parentId: undefined });
    expect(parseParentId("")).toEqual({ ok: true, parentId: undefined });
    expect(parseParentId("42")).toEqual({ ok: true, parentId: 42 });
  });

  it.each(["0", "-1", "1.5", "abc", "01", "1e3", " 4", "9".repeat(20)])("refuse %j", (value) => {
    expect(parseParentId(value)).toEqual({ ok: false });
  });

  it("refuse un fichier ou un nombre", () => {
    expect(parseParentId(new File([], "x"))).toEqual({ ok: false });
    expect(parseParentId(4)).toEqual({ ok: false });
  });
});
