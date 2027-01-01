import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextPollDelay, POLL_MAX_DELAY_MS, retryAfterMs, useCommentPolling } from "./use-comment-polling";

const okBody = (comments: unknown[] = []) => new Response(JSON.stringify({ status: "ok", comments }), { status: 200 });

let hidden = false;
beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

describe("nextPollDelay", () => {
  it("double à chaque échec et plafonne", () => {
    expect(nextPollDelay(15_000, 0)).toBe(15_000);
    expect(nextPollDelay(15_000, 1)).toBe(30_000);
    expect(nextPollDelay(15_000, 2)).toBe(60_000);
    expect(nextPollDelay(15_000, 10)).toBe(POLL_MAX_DELAY_MS);
  });
});

describe("useCommentPolling", () => {
  it("relit à intervalle régulier, par la route du site, et transmet les commentaires", async () => {
    const fetchMock = vi.fn(async () => okBody([{ id: "1" }]));
    vi.stubGlobal("fetch", fetchMock);
    const onComments = vi.fn();
    renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments }));
    expect(fetchMock).not.toHaveBeenCalled(); // pas de requête au chargement : la page vient d'être lue
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/api/topics/25/comments");
    expect(onComments).toHaveBeenCalledWith([{ id: "1" }]);
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("n'envoie jamais deux requêtes à la fois", async () => {
    let release: () => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { release = () => resolve(okBody()); }));
    vi.stubGlobal("fetch", fetchMock);
    renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments: vi.fn() }));
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release();
    await flush();
  });

  it("se met en pause quand l'onglet est caché et reprend au retour", async () => {
    const fetchMock = vi.fn(async () => okBody());
    vi.stubGlobal("fetch", fetchMock);
    renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments: vi.fn() }));
    hidden = true;
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(fetchMock).not.toHaveBeenCalled();
    hidden = false;
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("recule après un échec, annonce l'interruption après trois échecs, puis reprend", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments: vi.fn() }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); // échec 1 -> prochain délai 2 s
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1999); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(result.current).toBe("interrupted");
    fetchMock.mockImplementation(async () => okBody());
    await act(async () => { await vi.advanceTimersByTimeAsync(8000); });
    expect(result.current).toBe("active");
  });

  it("429 : patiente le temps demandé par Retry-After, sans message d'interruption, puis reprend", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: "rate-limited" }), { status: 429, headers: { "Retry-After": "20" } }));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments: vi.fn() }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(19_000); });
    expect(fetchMock).toHaveBeenCalledTimes(1); // pas de relance avant les 20 s demandées
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 4; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(result.current).toBe("active"); // jamais « interrompue » pour un 429
    fetchMock.mockImplementation(async () => okBody([{ id: "9" }]));
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(result.current).toBe("active");
  });

  it("Retry-After inutilisable ou énorme : délai prudent et borné", () => {
    expect(retryAfterMs("20")).toBe(20_000);
    expect(retryAfterMs("99999")).toBe(POLL_MAX_DELAY_MS);
    expect(retryAfterMs("demain")).toBeUndefined();
    expect(retryAfterMs(null)).toBeUndefined();
  });

  it("s'arrête proprement au démontage : minuteur annulé, requête en cours interrompue", async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: unknown, init?: RequestInit) => { signal = init?.signal ?? undefined; return new Promise<Response>(() => {}); });
    vi.stubGlobal("fetch", fetchMock);
    const { unmount } = renderHook(() => useCommentPolling({ topicId: "25", enabled: true, intervalMs: 1000, onComments: vi.fn() }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    unmount();
    expect(signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
