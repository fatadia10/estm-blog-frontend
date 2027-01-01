import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Comment } from "@/domain/blog";
import type { PublishOutcome } from "./comment-client";

const mocks = vi.hoisted(() => ({
  publish: vi.fn(),
  endSession: vi.fn(),
  readSessionToken: vi.fn(),
  isSameOriginMutation: vi.fn(),
  getCurrentMember: vi.fn(),
  listComments: vi.fn(),
}));

vi.mock("./comment-client", () => ({ createCommentPublisher: () => ({ publish: mocks.publish }) }));
vi.mock("@/features/api-base-url", () => ({ resolveApiBaseUrl: () => "http://service.invalid" }));
vi.mock("@/features/session/session", () => ({
  endSession: mocks.endSession,
  readSessionToken: (...args: unknown[]) => mocks.readSessionToken(...args),
  isSameOriginMutation: mocks.isSameOriginMutation,
  getCurrentMember: mocks.getCurrentMember,
}));
vi.mock("@/features/topics/topic-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/topics/topic-service")>()),
  getTopicRepository: () => ({ listComments: mocks.listComments }),
}));

import { publishCommentAction } from "./actions";
import { INITIAL_COMMENT_STATE } from "./comment-state";
import { FAKE_TOKEN } from "../../../tests/support/fake-credentials.mjs";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const created: Comment = { id: "77", topicId: "25", author: { id: "101", displayName: "Membre A" }, body: "Bonjour", parentId: null, publishedAt: new Date().toISOString() };
const run = (values: Record<string, string>, topic = "25") => publishCommentAction(topic, INITIAL_COMMENT_STATE, form(values));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isSameOriginMutation.mockResolvedValue(true);
  mocks.readSessionToken.mockResolvedValue("jeton-factice");
  mocks.getCurrentMember.mockResolvedValue({ status: "member", member: { id: "101", displayName: "Membre A", role: "member" } });
  mocks.publish.mockResolvedValue({ status: "created", comment: created } satisfies PublishOutcome);
  mocks.listComments.mockResolvedValue([]);
});

describe("publishCommentAction", () => {
  it("publie avec le jeton du membre seulement, sans champ d'auteur, et renvoie le commentaire créé", async () => {
    const state = await run({ body: "  Bonjour  " });
    expect(state).toMatchObject({ status: "success", comment: created });
    expect(mocks.publish).toHaveBeenCalledTimes(1);
    expect(mocks.publish).toHaveBeenCalledWith({ topicId: "25", body: "Bonjour", parentId: undefined, token: FAKE_TOKEN });
    expect(JSON.stringify(mocks.publish.mock.calls[0][0])).not.toMatch(/author|api.?key|cle-/i);
  });

  it("rattache une réponse à son parent validé", async () => {
    await run({ body: "Oui", parent_id: "12" });
    expect(mocks.publish.mock.calls[0][0].parentId).toBe(12);
  });

  it.each(["0", "abc", "-3", "1.5"])("parent_id invalide %j : refus local, aucun appel", async (parent_id) => {
    const state = await run({ body: "Oui", parent_id });
    expect(state).toMatchObject({ status: "error", kind: "parent-unavailable", draft: "Oui" });
    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it.each([["", "Écrivez"], ["   ", "Écrivez"], ["x".repeat(5001), "trop long"]])("texte invalide : refus local, aucun appel, texte conservé", async (body, message) => {
    const state = await run({ body });
    expect(state).toMatchObject({ status: "error", kind: "empty-or-long", draft: body });
    expect(state.status === "error" && state.message).toMatch(message);
    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it("numéro de sujet invalide : aucun appel", async () => {
    expect(await run({ body: "x" }, "abc")).toMatchObject({ status: "error", kind: "not-found" });
    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it("sans session : invite à se reconnecter sans appeler le service, texte conservé", async () => {
    mocks.readSessionToken.mockResolvedValue(undefined);
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "session-expired", draft: "Mon texte" });
    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it("401 : la session est supprimée, le texte conservé", async () => {
    mocks.publish.mockResolvedValue({ status: "unauthorized" });
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "session-expired", draft: "Mon texte" });
    expect(mocks.endSession).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ status: "forbidden" }, undefined, "forbidden-account"],
    [{ status: "not-found" }, undefined, "not-found"],
    [{ status: "not-found" }, "5", "parent-unavailable"],
    [{ status: "invalid" }, undefined, "rejected"],
    [{ status: "invalid" }, "5", "parent-unavailable"],
    [{ status: "rate-limited" }, undefined, "rate-limited"],
  ] as const)("%j (parent %s) : message distinct %s, texte conservé, session intacte", async (outcome, parent, kind) => {
    mocks.publish.mockResolvedValue(outcome);
    const state = await run({ body: "Mon texte", ...(parent ? { parent_id: parent } : {}) });
    expect(state).toMatchObject({ status: "error", kind, draft: "Mon texte" });
    expect(mocks.endSession).not.toHaveBeenCalled();
  });

  it("résultat incertain : un vrai doublon créé APRÈS l'envoi est reconnu comme publié, sans second envoi", async () => {
    mocks.publish.mockResolvedValue({ status: "uncertain" });
    mocks.listComments.mockResolvedValueOnce([]); // fil connu avant l'envoi
    mocks.listComments.mockResolvedValueOnce([{ ...created, body: "Mon texte", publishedAt: new Date(Date.now() + 1000).toISOString() }]);
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "success", comment: { id: "77" } });
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });

  it("résultat incertain : le même texte publié 10 s AVANT l'envoi n'est jamais pris pour un succès (texte conservé, erreur)", async () => {
    const earlier = { ...created, body: "Merci beaucoup !", publishedAt: new Date(Date.now() - 10_000).toISOString() };
    mocks.publish.mockResolvedValue({ status: "uncertain" });
    mocks.listComments.mockResolvedValue([earlier]); // déjà présent avant et après l'envoi
    expect(await run({ body: "Merci beaucoup !" })).toMatchObject({ status: "error", kind: "uncertain", draft: "Merci beaucoup !" });
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });

  it("résultat incertain : un commentaire déjà connu n'est pas reconnu même s'il est très récent (identifiant déjà dans le fil)", async () => {
    const recent = { ...created, body: "Mon texte", publishedAt: new Date(Date.now() + 500).toISOString() };
    mocks.publish.mockResolvedValue({ status: "uncertain" });
    mocks.listComments.mockResolvedValue([recent]);
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "uncertain", draft: "Mon texte" });
  });

  it("résultat incertain sans trace dans la liste : message d'incertitude, texte conservé, aucun renvoi", async () => {
    mocks.publish.mockResolvedValue({ status: "uncertain" });
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "uncertain", draft: "Mon texte" });
    expect(mocks.publish).toHaveBeenCalledTimes(1);
  });

  it("résultat incertain et relecture impossible : reste « incertain »", async () => {
    mocks.publish.mockResolvedValue({ status: "uncertain" });
    mocks.listComments.mockRejectedValue(new Error("coupé"));
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "uncertain" });
  });

  it("refuse une requête qui ne vient pas du site", async () => {
    mocks.isSameOriginMutation.mockResolvedValue(false);
    expect(await run({ body: "Mon texte" })).toMatchObject({ status: "error", kind: "forbidden-origin", draft: "Mon texte" });
    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it("ne renvoie ni jeton ni clé dans aucun état", async () => {
    mocks.publish.mockResolvedValue({ status: "rate-limited" });
    expect(JSON.stringify(await run({ body: "Mon texte" }))).not.toContain("jeton-factice");
  });
});
