import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthClient } from "./auth-client";
import { INITIAL_LOGIN_STATE } from "./login-state";

const mocks = vi.hoisted(() => ({
  startSession: vi.fn(),
  endSession: vi.fn(),
  readSessionToken: vi.fn(),
  isSameOriginMutation: vi.fn(),
  client: undefined as undefined | AuthClient,
}));

vi.mock("next/navigation", () => ({
  redirect: (target: string) => { throw Object.assign(new Error("NEXT_REDIRECT"), { target }); },
}));
vi.mock("./session", () => ({
  startSession: mocks.startSession,
  endSession: mocks.endSession,
  readSessionToken: (...args: unknown[]) => mocks.readSessionToken(...args),
  isSameOriginMutation: mocks.isSameOriginMutation,
  getAuthClient: () => mocks.client,
}));

import { loginAction, logoutAction } from "./actions";
import { FAKE_TOKEN, PWD } from "../../../tests/support/fake-credentials.mjs";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const redirectOf = async (run: () => Promise<unknown>) => {
  try { await run(); } catch (error) { return (error as { target?: string }).target; }
  return undefined;
};
const stubClient = (overrides: Partial<AuthClient>): AuthClient => ({
  login: vi.fn(),
  fetchMember: vi.fn(),
  logout: vi.fn(),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isSameOriginMutation.mockResolvedValue(true);
  mocks.readSessionToken.mockResolvedValue(undefined);
  mocks.client = undefined;
});

describe("loginAction", () => {
  it("connexion réussie : cookie posé avec la durée du service, retour à la page demandée", async () => {
    const login = vi.fn(async () => ({ status: "ok" as const, grant: { token: FAKE_TOKEN, expiresInSeconds: 600 } }));
    mocks.client = stubClient({ login });
    const target = await redirectOf(() => loginAction(INITIAL_LOGIN_STATE, form({ email: " a@exemple.invalid ", password: "mdp-factice", next: "/topics/25" })));
    expect(target).toBe("/topics/25");
    expect(login).toHaveBeenCalledWith("a@exemple.invalid", "mdp-factice");
    expect(mocks.startSession).toHaveBeenCalledWith("jeton-factice", 600);
  });

  it.each(["//autre.test", "https://autre.test", "/\\autre.test", ""])("cible hostile %j : retour à l'accueil", async (next) => {
    mocks.client = stubClient({ login: vi.fn(async () => ({ status: "ok" as const, grant: { token: "t", expiresInSeconds: 60 } })) });
    expect(await redirectOf(() => loginAction(INITIAL_LOGIN_STATE, form({ email: "a@exemple.invalid", password: "x", next })))).toBe("/");
  });

  it("champs invalides : erreurs par champ, aucun appel au service, mot de passe absent de l'état", async () => {
    const login = vi.fn();
    mocks.client = stubClient({ login });
    const state = await loginAction(INITIAL_LOGIN_STATE, form({ email: "pas-une-adresse", password: "" }));
    expect(login).not.toHaveBeenCalled();
    expect(state).toMatchObject({ status: "error", kind: "validation", email: "pas-une-adresse" });
    expect(state.status === "error" && state.fieldErrors.email && state.fieldErrors.password).toBeTruthy();
    expect(mocks.startSession).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid-credentials", "Adresse ou mot de passe incorrect."],
    ["validation", /pas accepté/],
    ["rate-limited", /Trop de tentatives/],
    ["unavailable", /indisponible/],
  ] as const)("issue %s : message écrit par le site, aucune session, aucun mot de passe renvoyé", async (status, message) => {
    mocks.client = stubClient({ login: vi.fn(async () => ({ status }) as never) });
    const state = await loginAction(INITIAL_LOGIN_STATE, form({ email: "a@exemple.invalid", password: PWD }));
    expect(state.status).toBe("error");
    expect(state.status === "error" && state.message).toMatch(message);
    expect(state.email).toBe("a@exemple.invalid");
    expect(JSON.stringify(state)).not.toContain("mot-de-passe-factice");
    expect(mocks.startSession).not.toHaveBeenCalled();
  });

  it("refuse une requête qui ne vient pas du site, sans appeler le service", async () => {
    const login = vi.fn();
    mocks.client = stubClient({ login });
    mocks.isSameOriginMutation.mockResolvedValue(false);
    const state = await loginAction(INITIAL_LOGIN_STATE, form({ email: "a@exemple.invalid", password: "x" }));
    expect(state).toMatchObject({ status: "error", kind: "forbidden" });
    expect(login).not.toHaveBeenCalled();
  });

  it("service non configuré : indisponible, sans session", async () => {
    const state = await loginAction(INITIAL_LOGIN_STATE, form({ email: "a@exemple.invalid", password: "x" }));
    expect(state).toMatchObject({ status: "error", kind: "unavailable" });
  });
});

describe("logoutAction", () => {
  it.each([
    ["confirmed", "deconnecte"],
    ["unauthorized", "expiree"],
    ["unavailable", "non-confirme"],
  ] as const)("service : %s -> cookie supprimé et message %s", async (outcome, notice) => {
    mocks.readSessionToken.mockResolvedValue("jeton-factice");
    const logout = vi.fn(async () => outcome);
    mocks.client = stubClient({ logout });
    expect(await redirectOf(() => logoutAction())).toBe(`/connexion?statut=${notice}`);
    expect(logout).toHaveBeenCalledWith("jeton-factice");
    expect(mocks.endSession).toHaveBeenCalledTimes(1);
  });

  it("sans cookie : aucun appel au service, mais le cookie est tout de même effacé", async () => {
    const logout = vi.fn();
    mocks.client = stubClient({ logout });
    expect(await redirectOf(() => logoutAction())).toBe("/connexion?statut=deconnecte");
    expect(logout).not.toHaveBeenCalled();
    expect(mocks.endSession).toHaveBeenCalledTimes(1);
  });

  it("requête intersite : ni appel au service ni changement de session", async () => {
    mocks.readSessionToken.mockResolvedValue("jeton-factice");
    const logout = vi.fn();
    mocks.client = stubClient({ logout });
    mocks.isSameOriginMutation.mockResolvedValue(false);
    expect(await redirectOf(() => logoutAction())).toBe("/");
    expect(logout).not.toHaveBeenCalled();
    expect(mocks.endSession).not.toHaveBeenCalled();
  });
});
