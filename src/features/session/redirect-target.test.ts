import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect-target";

describe("safeNextPath", () => {
  it("garde un chemin interne, avec sa requête", () => {
    expect(safeNextPath("/topics/25")).toBe("/topics/25");
    expect(safeNextPath("/topics/25?a=1")).toBe("/topics/25?a=1");
    expect(safeNextPath("/")).toBe("/");
  });

  it.each([
    "//autre.test",
    "//autre.test/chemin",
    "https://autre.test",
    "http://autre.test/x",
    "/\\autre.test",
    "/\\/autre.test",
    "\\\\autre.test",
    "javascript:alert(1)",
    "data:text/html,x",
    "autre.test",
    "topics/25",
    "",
    " /topics/25",
    "/topics/25\n",
    "/\t/autre.test",
    "/a\u0000b",
    "/.//autre.test",
    "/.//autre.test/x",
    "/a/..//autre.test",
    "/..//autre.test",
    "/%2e//autre.test",
    "/x/%2e%2e//autre.test",
    "/%2f/autre.test",
    "/%2F%2Fautre.test",
    "/%5cautre.test",
    "/%5Cautre.test",
    "/connexion",
    "/connexion?next=/",
    "/" + "a".repeat(600),
  ])("renvoie à l'accueil pour %j", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });

  it("ignore tout ce qui n'est pas du texte", () => {
    for (const value of [undefined, null, 12, ["/topics/1"], {}]) expect(safeNextPath(value)).toBe("/");
  });

  it("est idempotente et ne renvoie jamais un résultat que la validation refuserait", () => {
    const samples = ["/topics/25", "/topics/25?a=1", "/./topics/25", "/a/../topics/25", "/.//autre.test", "/..//autre.test", "/%2e//autre.test", "/x/%2e%2e//autre.test", "//autre.test", "/%2f/x", "/%5cx", "/a//b"];
    for (const value of samples) {
      const once = safeNextPath(value);
      expect(safeNextPath(once), value).toBe(once);
      expect(once, value).toMatch(/^\/(?![/\\])/);
    }
    expect(safeNextPath("/./topics/25")).toBe("/topics/25");
  });
});
