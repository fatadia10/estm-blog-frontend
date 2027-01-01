// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAKE_KEY } from "../../../tests/support/fake-credentials.mjs";

const originalEnv = { ...process.env };

async function load() {
  vi.resetModules();
  return import("./comment-feed.server");
}

beforeEach(() => {
  process.env.ESTM_BLOG_API_URL = "http://service.invalid";
});
afterEach(() => {
  process.env = { ...originalEnv };
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const okResponse = () => new Response(JSON.stringify([]), { status: 200 });
const authorizationOf = (fetchMock: ReturnType<typeof vi.fn>, call: number) => ((fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1].headers as Record<string, string>).Authorization;

describe("comment-feed.server", () => {
  it("clé présente : lecture avec ApiKey seul ; la clé ne figure pas dans le résultat ni dans le cache", async () => {
    process.env.ESTM_BLOG_API_KEY = FAKE_KEY;
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const { isLiveUpdateConfigured, readCommentsWithKey } = await load();
    expect(isLiveUpdateConfigured()).toBe(true);
    const result = await readCommentsWithKey("25");
    expect(result).toEqual({ status: "ok", comments: [] });
    expect(JSON.stringify(result)).not.toContain(FAKE_KEY);
    expect(authorizationOf(fetchMock, 0)).toBe(`ApiKey ${FAKE_KEY}`);
    expect(JSON.stringify(await readCommentsWithKey("25"))).not.toContain(FAKE_KEY); // renvoyé depuis la mémoire
  });

  it.each([undefined, "", "   ", "a b"])("clé absente ou vide (%j) : lecture publique, sans aucun en-tête d'authentification", async (key) => {
    if (key === undefined) delete process.env.ESTM_BLOG_API_KEY;
    else process.env.ESTM_BLOG_API_KEY = key;
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const { isLiveUpdateConfigured, readCommentsWithKey } = await load();
    expect(isLiveUpdateConfigured()).toBe(true); // la clé est facultative
    expect(await readCommentsWithKey("25")).toEqual({ status: "ok", comments: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authorizationOf(fetchMock, 0)).toBeUndefined();
  });

  it("clé refusée : relit sans en-tête au même appel ; à la lecture suivante la clé est réessayée (un oubli réparé est repris)", async () => {
    process.env.ESTM_BLOG_API_KEY = FAKE_KEY;
    let clock = 0;
    const now = () => clock;
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => ((init?.headers as Record<string, string>).Authorization ? new Response("{}", { status: 401 }) : okResponse()));
    vi.stubGlobal("fetch", fetchMock);
    const { readCommentsWithKey, FEED_CACHE_TTL_MS } = await load();
    expect(await readCommentsWithKey("25", now)).toEqual({ status: "ok", comments: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2); // clé refusée, puis lecture publique
    expect(authorizationOf(fetchMock, 0)).toBe(`ApiKey ${FAKE_KEY}`);
    expect(authorizationOf(fetchMock, 1)).toBeUndefined();
    clock += FEED_CACHE_TTL_MS + 1;
    expect(await readCommentsWithKey("25", now)).toEqual({ status: "ok", comments: [] });
    expect(fetchMock).toHaveBeenCalledTimes(4); // clé réessayée (refusée), puis lecture publique
    expect(authorizationOf(fetchMock, 2)).toBe(`ApiKey ${FAKE_KEY}`);
    expect(authorizationOf(fetchMock, 3)).toBeUndefined();
  });

  it("regroupe les lectures simultanées d'un même sujet en une seule requête sortante", async () => {
    process.env.ESTM_BLOG_API_KEY = FAKE_KEY;
    let release: () => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { release = () => resolve(okResponse()); }));
    vi.stubGlobal("fetch", fetchMock);
    const { readCommentsWithKey } = await load();
    const all = Promise.all([readCommentsWithKey("25"), readCommentsWithKey("25"), readCommentsWithKey("25")]);
    release();
    await all;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("cache de 8 s par sujet : pas de nouvelle requête dans la fenêtre, une seule après, et un sujet ne masque pas un autre", async () => {
    process.env.ESTM_BLOG_API_KEY = FAKE_KEY;
    let clock = 1_000;
    const now = () => clock;
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const { readCommentsWithKey, FEED_CACHE_TTL_MS } = await load();
    expect(FEED_CACHE_TTL_MS).toBeGreaterThanOrEqual(5_000);
    expect(FEED_CACHE_TTL_MS).toBeLessThanOrEqual(10_000);
    await readCommentsWithKey("25", now);
    clock += FEED_CACHE_TTL_MS - 1;
    await readCommentsWithKey("25", now);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await readCommentsWithKey("26", now);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    clock += 2;
    await readCommentsWithKey("25", now);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("réglage de test ESTM_BLOG_FEED_CACHE_MS : 0 désactive la mémoire, une valeur hors plage est ignorée (8 s)", async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    process.env.ESTM_BLOG_FEED_CACHE_MS = "0";
    let loaded = await load();
    await loaded.readCommentsWithKey("25");
    await loaded.readCommentsWithKey("25");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fetchMock.mockClear();
    process.env.ESTM_BLOG_FEED_CACHE_MS = "99999999";
    loaded = await load();
    await loaded.readCommentsWithKey("25");
    await loaded.readCommentsWithKey("25");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ne mémorise jamais une panne : la lecture suivante repart vers le service", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const { readCommentsWithKey } = await load();
    expect(await readCommentsWithKey("25")).toEqual({ status: "unavailable" });
    fetchMock.mockImplementation(async () => okResponse());
    expect(await readCommentsWithKey("25")).toEqual({ status: "ok", comments: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("borne la mémoire : au-delà du maximum, les plus anciens sujets sont retirés", async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal("fetch", fetchMock);
    const { readCommentsWithKey, FEED_CACHE_MAX_ENTRIES } = await load();
    for (let id = 1; id <= FEED_CACHE_MAX_ENTRIES + 5; id += 1) await readCommentsWithKey(String(id));
    const before = fetchMock.mock.calls.length;
    await readCommentsWithKey("1"); // le plus ancien a été retiré
    expect(fetchMock.mock.calls.length).toBe(before + 1);
    await readCommentsWithKey(String(FEED_CACHE_MAX_ENTRIES + 5)); // le plus récent est encore là
    expect(fetchMock.mock.calls.length).toBe(before + 1);
  });

  it("adresse du service absente : aucune requête", async () => {
    delete process.env.ESTM_BLOG_API_URL;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { isLiveUpdateConfigured, readCommentsWithKey } = await load();
    expect(isLiveUpdateConfigured()).toBe(false);
    expect(await readCommentsWithKey("25")).toEqual({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuse d'être importé dans un navigateur", async () => {
    vi.stubGlobal("window", {});
    await expect(load()).rejects.toThrow(/côté serveur/);
  });
});
