import { describe, expect, it } from "vitest";
import { isSameOriginRequest, shouldUseSecureCookie } from "./request-security";

const base = { origin: null, host: "blog.exemple.test", forwardedHost: null, fetchSite: null };

describe("isSameOriginRequest", () => {
  it("accepte l'origine du site, derrière un proxy aussi", () => {
    expect(isSameOriginRequest({ ...base, origin: "https://blog.exemple.test" })).toBe(true);
    expect(isSameOriginRequest({ ...base, host: "interne:3000", forwardedHost: "blog.exemple.test, autre", origin: "https://blog.exemple.test" })).toBe(true);
  });

  it("refuse une autre origine, un sous-domaine, une origine illisible ou « null »", () => {
    for (const origin of ["https://autre.test", "https://blog.exemple.test.autre.test", "https://x.blog.exemple.test", "null", "pas une adresse"]) {
      expect(isSameOriginRequest({ ...base, origin }), origin).toBe(false);
    }
  });

  it("sans Origin, refuse seulement ce que le navigateur déclare intersite", () => {
    expect(isSameOriginRequest(base)).toBe(true);
    expect(isSameOriginRequest({ ...base, fetchSite: "same-origin" })).toBe(true);
    expect(isSameOriginRequest({ ...base, fetchSite: "cross-site" })).toBe(false);
    expect(isSameOriginRequest({ ...base, fetchSite: "same-site" })).toBe(false);
  });
});

describe("shouldUseSecureCookie", () => {
  const request = { nodeEnv: "development", origin: null, forwardedProto: null, host: "127.0.0.1:3100" };

  it("est Secure en HTTPS, directement ou derrière un proxy", () => {
    expect(shouldUseSecureCookie({ ...request, origin: "https://blog.exemple.test" })).toBe(true);
    expect(shouldUseSecureCookie({ ...request, forwardedProto: "https, http" })).toBe(true);
  });

  it("est Secure en production, sauf sur la machine locale", () => {
    expect(shouldUseSecureCookie({ ...request, nodeEnv: "production", host: "blog.exemple.test" })).toBe(true);
    expect(shouldUseSecureCookie({ ...request, nodeEnv: "production", host: "localhost:3000" })).toBe(false);
  });

  it("n'est pas Secure en développement local en HTTP", () => {
    expect(shouldUseSecureCookie({ ...request, origin: "http://127.0.0.1:3100" })).toBe(false);
  });
});
