import { describe, expect, it } from "vitest";
import { cookieLifetimeSeconds, parseLoginGrant, parseMember } from "./session-mapper";
import { TOKEN_B } from "../../../tests/support/fake-credentials.mjs";

describe("parseLoginGrant", () => {
  it("accepte une réponse de connexion conforme", () => {
    expect(parseLoginGrant({ access_token: TOKEN_B, token_type: "Bearer", expires_in: 3600 })).toEqual({ token: TOKEN_B, expiresInSeconds: 3600 });
    expect(parseLoginGrant({ access_token: "x", token_type: "bearer", expires_in: 59.9 })?.expiresInSeconds).toBe(59);
  });

  it.each([
    null,
    "texte",
    [],
    {},
    { access_token: "", token_type: "Bearer", expires_in: 60 },
    { access_token: "a b", token_type: "Bearer", expires_in: 60 },
    { access_token: "a\r\nSet-Cookie: x", token_type: "Bearer", expires_in: 60 },
    { access_token: "x".repeat(4097), token_type: "Bearer", expires_in: 60 },
    { access_token: 12, token_type: "Bearer", expires_in: 60 },
    { access_token: "x", token_type: "Basic", expires_in: 60 },
    { access_token: "x", token_type: "Bearer" },
    { access_token: "x", token_type: "Bearer", expires_in: 0 },
    { access_token: "x", token_type: "Bearer", expires_in: -5 },
    { access_token: "x", token_type: "Bearer", expires_in: "3600" },
    { access_token: "x", token_type: "Bearer", expires_in: Number.POSITIVE_INFINITY },
  ])("refuse %j", (value) => {
    expect(parseLoginGrant(value)).toBeUndefined();
  });
});

describe("cookieLifetimeSeconds", () => {
  it("retire une petite marge à la durée du service", () => {
    expect(cookieLifetimeSeconds(3600)).toBe(3570);
    expect(cookieLifetimeSeconds(100)).toBe(90);
    expect(cookieLifetimeSeconds(5)).toBe(5);
    expect(cookieLifetimeSeconds(1)).toBe(1);
  });

  it("plafonne à 30 jours", () => {
    expect(cookieLifetimeSeconds(10 * 365 * 24 * 3600)).toBe(30 * 24 * 3600);
  });
});

describe("parseMember", () => {
  it("ne garde ni courriel ni identifiant technique", () => {
    const member = parseMember({ id: 7, email: "membre@exemple.invalid", username: "technique", display_name: " Membre Synthétique ", role: "student" });
    expect(member).toEqual({ id: "7", displayName: "Membre Synthétique", role: "student" });
    expect(JSON.stringify(member)).not.toContain("exemple.invalid");
    expect(JSON.stringify(member)).not.toContain("technique");
  });

  it("accepte un rôle inconnu sans le promouvoir", () => {
    expect(parseMember({ id: 1, display_name: "A", role: "root" })?.role).toBe("unknown");
  });

  it.each([null, [], {}, { id: "1", display_name: "A" }, { id: 0, display_name: "A" }, { id: 1.5, display_name: "A" }, { id: 1, display_name: "  " }, { id: 1 }])("refuse %j", (value) => {
    expect(parseMember(value)).toBeUndefined();
  });
});
