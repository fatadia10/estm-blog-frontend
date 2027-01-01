// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const read = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/features/comments/comment-feed.server", () => ({ readCommentsWithKey: read }));

async function freshRoute() {
  vi.resetModules();
  return (await import("../../app/api/topics/[id]/comments/route")).GET;
}
const call = (get: Awaited<ReturnType<typeof freshRoute>>, id: string, headers: Record<string, string> = {}) =>
  get(new Request("http://site.test/api/topics/x/comments", { headers }), { params: Promise.resolve({ id }) });

beforeEach(() => read.mockReset());

describe("GET /api/topics/[id]/comments", () => {
  it("renvoie le résultat de la relecture, sans cache navigateur", async () => {
    read.mockResolvedValue({ status: "ok", comments: [] });
    const response = await call(await freshRoute(), "25");
    expect(await response.json()).toEqual({ status: "ok", comments: [] });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(read).toHaveBeenCalledWith("25");
  });

  it("refuse un numéro de sujet invalide sans appeler le service ni compter dans la limite", async () => {
    const get = await freshRoute();
    for (const id of ["abc", "0", "1.5", "../x"]) expect((await call(get, id)).status).toBe(404);
    expect(read).not.toHaveBeenCalled();
  });

  it("limite par adresse : 429 avec Retry-After au-delà de 30 requêtes par minute, sans appel sortant de plus", async () => {
    read.mockResolvedValue({ status: "ok", comments: [] });
    const get = await freshRoute();
    const mine = { "x-forwarded-for": "203.0.113.9" };
    for (let i = 0; i < 30; i += 1) expect((await call(get, "25", mine)).status).toBe(200);
    const refused = await call(get, "25", mine);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect(await refused.json()).toEqual({ status: "rate-limited" });
    expect(read).toHaveBeenCalledTimes(30);
    expect((await call(get, "25", { "x-forwarded-for": "198.51.100.7" })).status).toBe(200); // un autre visiteur n'est pas touché
  });
});
