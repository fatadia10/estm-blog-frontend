import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LoginPanel } from "./login-panel";

describe("LoginPanel", () => {
  it("affiche le titre, le formulaire et un retour aux sujets", () => {
    render(<LoginPanel action={vi.fn()} next="/" />);
    expect(screen.getByRole("heading", { level: 1, name: "Se connecter" })).toBeInTheDocument();
    expect(screen.getByLabelText("Mot de passe")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retour aux sujets" })).toHaveAttribute("href", "/");
    expect(screen.queryByText(/déconnecté/i)).not.toBeInTheDocument();
  });

  it("annonce honnêtement une déconnexion non confirmée par le service", () => {
    render(<LoginPanel action={vi.fn()} next="/" notice="non-confirme" />);
    expect(screen.getByText(/le service n’a pas confirmé/i)).toHaveAttribute("role", "status");
  });

  it("propose de continuer plutôt que le formulaire à un membre déjà connecté", () => {
    render(<LoginPanel action={vi.fn()} next="/topics/25" signedInAs="Membre Synthétique A" />);
    expect(screen.getByText("Membre Synthétique A")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continuer" })).toHaveAttribute("href", "/topics/25");
    expect(screen.queryByLabelText("Mot de passe")).not.toBeInTheDocument();
  });
});
