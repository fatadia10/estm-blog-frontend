import { describe, expect, it, vi } from "vitest";
import { createAuthClient } from "./auth-client";
import { FAKE_TOKEN, PWD } from "../../../tests/support/fake-credentials.mjs";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function clientWith(respond: () => Response | Promise<Response>) {
  const fetchImpl = vi.fn(async (...args: [unknown, RequestInit?]) => { void args; return respond(); });
  return { fetchImpl, client: createAuthClient({ baseUrl: "http://service.invalid/", fetchImpl: fetchImpl as unknown as typeof fetch }) };
}
const headersOf = (call: unknown[]) => (call[1] as RequestInit).headers as Record<string, string>;

describe("createAuthClient.login", () => {
  it("envoie l'adresse et le mot de passe seulement, sans aucun en-tête d'authentification, et renvoie le jeton", async () => {
    const { client, fetchImpl } = clientWith(() => json(200, { access_token: FAKE_TOKEN, token_type: "Bearer", expires_in: 120 }));
    const outcome = await client.login("a@exemple.invalid", "mot-de-passe-factice");
    expect(outcome).toEqual({ status: "ok", grant: { token: FAKE_TOKEN, expiresInSeconds: 120 } });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://service.invalid/api/v1/auth/login");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ email: "a@exemple.invalid", password: PWD });
    expect(Object.keys(headersOf(fetchImpl.mock.calls[0]))).not.toContain("Authorization");
    expect(init.cache).toBe("no-store");
    expect(init.credentials).toBe("omit");
  });

  it.each([
    [401, "invalid-credentials"],
    [400, "validation"],
    [422, "validation"],
    [429, "rate-limited"],
    [500, "unavailable"],
    [503, "unavailable"],
    [403, "unavailable"],
  ])("traduit %i en %s", async (status, expected) => {
    const { client } = clientWith(() => json(status, { error: { message: "texte du service à ne pas reprendre" } }));
    expect((await client.login("a@exemple.invalid", "x")).status).toBe(expected);
  });

  it("traite un service coupé, une réponse non JSON ou inattendue comme indisponible, sans session", async () => {
    expect((await clientWith(() => { throw new TypeError("réseau"); }).client.login("a@exemple.invalid", "x")).status).toBe("unavailable");
    expect((await clientWith(() => new Response("<html>", { status: 200 })).client.login("a@exemple.invalid", "x")).status).toBe("unavailable");
    expect((await clientWith(() => json(200, { access_token: "x" })).client.login("a@exemple.invalid", "x")).status).toBe("unavailable");
  });
});

describe("createAuthClient.fetchMember", () => {
  it("envoie le jeton en Bearer, jamais de clé d'API, et ne renvoie que le profil réduit", async () => {
    const { client, fetchImpl } = clientWith(() => json(200, { id: 5, email: "secret@exemple.invalid", display_name: "Nom", role: "member" }));
    const outcome = await client.fetchMember("jeton-factice");
    expect(outcome).toEqual({ status: "ok", member: { id: "5", displayName: "Nom", role: "member" } });
    expect(JSON.stringify(outcome)).not.toContain("secret@");
    const headers = headersOf(fetchImpl.mock.calls[0]);
    expect(headers.Authorization).toBe("Bearer jeton-factice");
    expect(Object.keys(headers).map((name) => name.toLowerCase())).not.toContain("x-api-key");
    expect(Object.values(headers).join(" ")).not.toContain("ApiKey");
  });

  it("distingue jeton refusé (401) et service indisponible", async () => {
    expect((await clientWith(() => json(401, {})).client.fetchMember("t")).status).toBe("unauthorized");
    expect((await clientWith(() => json(503, {})).client.fetchMember("t")).status).toBe("unavailable");
    expect((await clientWith(() => { throw new Error("coupé"); }).client.fetchMember("t")).status).toBe("unavailable");
    expect((await clientWith(() => json(200, { id: "x" })).client.fetchMember("t")).status).toBe("unavailable");
  });
});

describe("createAuthClient.logout", () => {
  it("appelle POST /auth/logout en Bearer et distingue les issues", async () => {
    const { client, fetchImpl } = clientWith(() => new Response(null, { status: 204 }));
    expect(await client.logout("jeton-factice")).toBe("confirmed");
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://service.invalid/api/v1/auth/logout");
    expect(init.method).toBe("POST");
    expect(headersOf(fetchImpl.mock.calls[0]).Authorization).toBe("Bearer jeton-factice");
    expect(await clientWith(() => json(401, {})).client.logout("t")).toBe("unauthorized");
    expect(await clientWith(() => json(500, {})).client.logout("t")).toBe("unavailable");
    expect(await clientWith(() => { throw new Error("coupé"); }).client.logout("t")).toBe("unavailable");
  });
});
