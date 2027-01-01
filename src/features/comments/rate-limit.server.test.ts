// @vitest-environment node
import { describe, expect, it } from "vitest";
import { clientAddress, createRateLimiter } from "./rate-limit.server";

describe("createRateLimiter", () => {
  it("laisse passer jusqu'à la limite puis refuse avec un délai, par adresse", () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, maxEntries: 10, now: () => clock });
    for (let i = 0; i < 3; i += 1) expect(limiter.check("1.1.1.1")).toEqual({ allowed: true });
    clock = 20_000;
    expect(limiter.check("1.1.1.1")).toEqual({ allowed: false, retryAfterSeconds: 40 });
    expect(limiter.check("2.2.2.2")).toEqual({ allowed: true }); // une autre adresse n'est pas touchée
  });

  it("repart à zéro à la fin de la fenêtre", () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, maxEntries: 10, now: () => clock });
    limiter.check("a");
    expect(limiter.check("a").allowed).toBe(false);
    clock = 1000;
    expect(limiter.check("a")).toEqual({ allowed: true });
  });

  it("nettoie les entrées échues et borne le nombre d'adresses suivies", () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 5, windowMs: 1000, maxEntries: 50, now: () => clock });
    for (let i = 0; i < 500; i += 1) limiter.check(`10.0.0.${i}`);
    expect(limiter.size()).toBeLessThanOrEqual(50);
    clock = 5000;
    limiter.check("nouvelle");
    expect(limiter.size()).toBe(1);
  });
});

describe("clientAddress", () => {
  const headers = (values: Record<string, string>) => new Headers(values);
  it("prend la dernière valeur de x-forwarded-for (celle du proxy), pas la première choisie par le client", () => {
    expect(clientAddress(headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
  });
  it("accepte une adresse IPv6, retombe sur x-real-ip, puis sur un seau commun", () => {
    expect(clientAddress(headers({ "x-forwarded-for": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(clientAddress(headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientAddress(headers({}))).toBe("inconnu");
  });
  it("une valeur de forme inattendue ne crée pas une entrée par valeur : seau commun", () => {
    expect(clientAddress(headers({ "x-forwarded-for": "<script>x</script>" }))).toBe("inconnu");
    expect(clientAddress(headers({ "x-forwarded-for": "a".repeat(200) }))).toBe("inconnu");
  });
});
