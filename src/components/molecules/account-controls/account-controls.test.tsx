import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountControls } from "./account-controls";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

describe("AccountControls", () => {
  beforeEach(() => { navigation.pathname = "/"; });

  it("visiteur : « Se connecter » et aucune action de déconnexion", () => {
    render(<AccountControls account={{ kind: "anonymous" }} logoutAction={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion");
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).not.toBeInTheDocument();
  });

  it("ramène au sujet courant après connexion", () => {
    navigation.pathname = "/topics/25";
    render(<AccountControls account={{ kind: "anonymous" }} logoutAction={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?next=%2Ftopics%2F25");
  });

  it("n'affiche pas « Se connecter » sur la page de connexion", () => {
    navigation.pathname = "/connexion";
    render(<AccountControls account={{ kind: "anonymous" }} logoutAction={vi.fn()} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("membre : son nom annoncé en clair et « Se déconnecter »", () => {
    render(<AccountControls account={{ kind: "member", displayName: "Membre Synthétique A" }} logoutAction={vi.fn()} />);
    expect(screen.getByRole("group", { name: "Compte" })).toHaveTextContent("Connecté en tant que Membre Synthétique A");
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toHaveAttribute("type", "submit");
    expect(screen.queryByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
  });

  it("service muet : le dit, sans proposer « Se connecter » ni inventer un nom", () => {
    render(<AccountControls account={{ kind: "unavailable" }} logoutAction={vi.fn()} />);
    expect(screen.getByText("Compte momentanément indisponible.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
  });
});
