import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StateMessage } from "./state-message";

describe("StateMessage", () => {
  it("annonce une erreur avec son action de reprise", () => {
    render(<StateMessage kind="error" title="Service indisponible" action={<button type="button">Réessayer</button>}>Le service ne répond pas.</StateMessage>);
    expect(screen.getByRole("alert")).toHaveTextContent("Service indisponible");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("annonce le chargement sans rôle d'alerte", () => {
    render(<StateMessage kind="loading" title="Chargement des sujets" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
