import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormField } from "./form-field";

describe("FormField", () => {
  it("associe un libellé visible au champ", () => {
    render(<FormField autoComplete="email" id="courriel" label="Adresse e-mail" name="email" type="email" />);
    const input = screen.getByLabelText("Adresse e-mail");
    expect(input).toHaveAttribute("autocomplete", "email");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("annonce l'erreur par un texte « Erreur : » relié au champ", () => {
    render(<FormField describedBy="general" error="Saisissez votre adresse." id="courriel" label="Adresse e-mail" name="email" />);
    const input = screen.getByLabelText("Adresse e-mail");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "courriel-erreur general");
    expect(screen.getByRole("alert")).toHaveTextContent("Erreur : Saisissez votre adresse.");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "courriel-erreur");
  });
});
