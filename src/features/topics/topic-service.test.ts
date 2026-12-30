import { afterEach, describe, expect, it, vi } from "vitest";
import { getTopicRepository, parseTopicId } from "./topic-service";

afterEach(() => vi.unstubAllEnvs());

describe("parseTopicId", () => {
  it("accepte un entier positif et refuse le reste", () => {
    expect(parseTopicId("42")).toBe("42");
    for (const value of ["0", "-1", "abc", "1.5", "01", "1e3", "", "99999999999999999999", "1/../2"]) {
      expect(parseTopicId(value)).toBeUndefined();
    }
  });
});

describe("getTopicRepository", () => {
  it("échoue clairement sans adresse de service, sans repli sur des données fictives", () => {
    vi.stubEnv("ESTM_BLOG_API_URL", "");
    expect(() => getTopicRepository()).toThrow(/ESTM_BLOG_API_URL/);
    vi.stubEnv("ESTM_BLOG_API_URL", "ftp://exemple.test");
    expect(() => getTopicRepository()).toThrow(/http/);
    vi.stubEnv("ESTM_BLOG_API_URL", "https://service.test");
    expect(() => getTopicRepository()).not.toThrow();
  });
});
