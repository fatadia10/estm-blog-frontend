import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LoginState } from "@/features/session/login-state";
import { LoginForm } from "./login-form";

const submit = async (container: HTMLElement) => {
  await act(async () => {
    fireEvent.submit(container.querySelector("form")!);
  });
};

describe("LoginForm", () => {
  it("expose des champs étiquetés avec les bons autocomplete, un mot de passe masqué et la cible de retour", () => {
    const { container } = render(<LoginForm action={vi.fn()} next="/topics/25" />);
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("autocomplete", "current-password");
    expect(container.querySelector('input[name="next"]')).toHaveValue("/topics/25");
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("annonce une erreur générale, garde l'adresse, ne réaffiche aucun mot de passe et replace le focus", async () => {
    const action = vi.fn(async (): Promise<LoginState> => ({ status: "error", kind: "credentials", message: "Adresse ou mot de passe incorrect.", fieldErrors: {}, email: "membre@exemple.invalid" }));
    const { container } = render(<LoginForm action={action} next="/" />);
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "secret-factice" } });
    await submit(container);

    expect(screen.getByRole("alert")).toHaveTextContent("Erreur : Adresse ou mot de passe incorrect.");
    expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("membre@exemple.invalid");
    expect(screen.getByLabelText("Mot de passe")).toHaveValue("");
    expect(container.innerHTML).not.toContain("secret-factice");
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("aria-describedby", "connexion-erreur");
    expect(screen.getByLabelText("Mot de passe")).toHaveFocus();
  });

  it("annonce l'erreur de chaque champ et place le focus sur le premier champ en erreur", async () => {
    const action = vi.fn(async (): Promise<LoginState> => ({
      status: "error",
      kind: "validation",
      message: "Corrigez les champs signalés.",
      fieldErrors: { email: "Saisissez votre adresse e-mail.", password: "Saisissez votre mot de passe." },
      email: "",
    }));
    const { container } = render(<LoginForm action={action} next="/" />);
    await submit(container);

    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getByLabelText("Adresse e-mail")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Mot de passe")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Adresse e-mail")).toHaveFocus();
  });

  it("désactive le bouton et annonce « Connexion en cours… » pendant l'envoi", async () => {
    let finish: (state: LoginState) => void = () => {};
    const action = vi.fn(() => new Promise<LoginState>((resolve) => { finish = resolve; }));
    const { container } = render(<LoginForm action={action} next="/" />);
    await submit(container);

    expect(screen.getByRole("button", { name: "Connexion en cours…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Connexion en cours…");

    await act(async () => finish({ status: "idle", email: "" }));
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
  });
});
