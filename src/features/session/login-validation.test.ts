import { describe, expect, it } from "vitest";
import { validateLoginInput } from "./login-validation";

describe("validateLoginInput", () => {
  it("accepte des identifiants bien formés et nettoie l'adresse seulement", () => {
    const { input, errors } = validateLoginInput("  membre@exemple.invalid ", "  mot de passe avec espaces  ");
    expect(errors).toEqual({});
    expect(input).toEqual({ email: "membre@exemple.invalid", password: "  mot de passe avec espaces  " });
  });

  it("signale les champs vides, par champ", () => {
    const { errors } = validateLoginInput("   ", "");
    expect(errors.email).toMatch(/saisissez/i);
    expect(errors.password).toMatch(/saisissez/i);
  });

  it("signale une adresse invalide ou trop longue", () => {
    for (const email of ["sans-arobase", "a@b", "a b@c.d", `${"a".repeat(250)}@b.cd`]) {
      expect(validateLoginInput(email, "x").errors.email, email).toMatch(/forme attendue/);
    }
  });

  it("refuse un mot de passe de plus de 1024 caractères", () => {
    expect(validateLoginInput("a@b.cd", "x".repeat(1024)).errors.password).toBeUndefined();
    expect(validateLoginInput("a@b.cd", "x".repeat(1025)).errors.password).toMatch(/trop long/);
  });

  it("traite une valeur absente ou non textuelle comme vide", () => {
    const { errors } = validateLoginInput(null, new File([], "x"));
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
  });
});
