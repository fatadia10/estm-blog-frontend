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

  it("garde la liste vide et l'introuvable calmes : ni alerte ni statut", () => {
    const { rerender } = render(<StateMessage kind="empty" title="Le fil est vide">Rien ici.</StateMessage>);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Le fil est vide" })).toBeInTheDocument();

    rerender(<StateMessage headingLevel={1} kind="not-found" title="Introuvable">Perdu.</StateMessage>);
    expect(screen.getByRole("heading", { level: 1, name: "Introuvable" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("distingue les quatre états par un marqueur lisible", () => {
    for (const kind of ["loading", "error", "empty", "not-found"] as const) {
      const { container, unmount } = render(<StateMessage kind={kind} title={kind} />);
      expect(container.querySelector(`[data-state="${kind}"]`)).not.toBeNull();
      unmount();
    }
  });
});
