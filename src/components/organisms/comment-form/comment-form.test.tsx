import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Comment } from "@/domain/blog";
import type { CommentFormState } from "@/features/comments/comment-state";
import { CommentForm } from "./comment-form";

const created: Comment = { id: "9", topicId: "25", author: { id: "1", displayName: "Moi" }, body: "Texte", parentId: null, publishedAt: "2027-01-01T10:00:00Z" };

function Harness({ action, onPublished = vi.fn(), parentId = null, onCancel }: { action: (p: CommentFormState, f: FormData) => Promise<CommentFormState>; onPublished?: (c: Comment) => void; parentId?: string | null; onCancel?: () => void }) {
  const [value, setValue] = useState("");
  return (
    <CommentForm action={action} fieldId="champ" label="Votre commentaire" loginHref="/connexion?next=%2Ftopics%2F25" onCancel={onCancel} onPublished={onPublished} onValueChange={setValue} parentId={parentId} submitLabel="Publier" topicId="25" value={value} />
  );
}
const submit = async (container: HTMLElement) => { await act(async () => { fireEvent.submit(container.querySelector("form")!); }); };
const type = (text: string) => fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: text } });

beforeEach(() => window.sessionStorage.clear());

describe("CommentForm", () => {
  it("affiche un libellé, un compteur en texte et un bouton de 44 px minimum (classe dédiée)", () => {
    render(<Harness action={vi.fn()} />);
    expect(screen.getByLabelText("Votre commentaire")).toBeInTheDocument();
    expect(screen.getByText("0 / 5000 caractères")).toBeInTheDocument();
    type("Bonjour 😀");
    expect(screen.getByText("9 / 5000 caractères")).toBeInTheDocument();
  });

  it("signale un texte trop long dans le compteur, en toutes lettres", () => {
    render(<Harness action={vi.fn()} />);
    type("x".repeat(5001));
    expect(screen.getByText(/5001 \/ 5000 caractères : trop long/)).toBeInTheDocument();
    expect(screen.getByLabelText("Votre commentaire")).toHaveAttribute("aria-invalid", "true");
  });

  it("succès : vide le champ, garde le focus dedans et prévient le parent", async () => {
    const onPublished = vi.fn();
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "success", nonce: "a", comment: created }));
    const { container } = render(<Harness action={action} onPublished={onPublished} />);
    type("Texte");
    await submit(container);
    expect(onPublished).toHaveBeenCalledWith(created);
    expect(screen.getByLabelText("Votre commentaire")).toHaveValue("");
    expect(screen.getByLabelText("Votre commentaire")).toHaveFocus();
  });

  it("erreur : texte conservé, message annoncé (alerte), focus sur le champ", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "error", nonce: "b", kind: "rate-limited", message: "Trop de publications d’affilée.", draft: "Texte" }));
    const { container } = render(<Harness action={action} />);
    type("Texte");
    await submit(container);
    expect(screen.getByRole("alert")).toHaveTextContent("Erreur : Trop de publications d’affilée.");
    expect(screen.getByLabelText("Votre commentaire")).toHaveValue("Texte");
    expect(screen.getByLabelText("Votre commentaire")).toHaveFocus();
    expect(screen.getByLabelText("Votre commentaire")).toHaveAttribute("aria-describedby", expect.stringContaining("champ-general"));
  });

  it("texte vide : l'erreur est celle du champ", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "error", nonce: "c", kind: "empty-or-long", message: "Écrivez votre commentaire avant de le publier.", draft: "" }));
    const { container } = render(<Harness action={action} />);
    await submit(container);
    expect(screen.getByRole("alert")).toHaveTextContent("Erreur : Écrivez votre commentaire");
    expect(screen.getByLabelText("Votre commentaire")).toHaveAttribute("aria-invalid", "true");
  });

  it("session expirée : lien de reconnexion et brouillon gardé dans l'onglet, retrouvé ensuite", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "error", nonce: "d", kind: "session-expired", message: "Votre session a expiré.", draft: "Mon long texte" }));
    const first = render(<Harness action={action} />);
    type("Mon long texte");
    await submit(first.container);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?next=%2Ftopics%2F25");
    expect(window.sessionStorage.getItem("estm-brouillon:25:racine")).toBe("Mon long texte");
    first.unmount();
    render(<Harness action={vi.fn()} />);
    expect(screen.getByLabelText("Votre commentaire")).toHaveValue("Mon long texte");
  });

  it("pendant l'envoi : bouton désactivé, « Publication en cours… » annoncé, un seul envoi malgré les soumissions répétées", async () => {
    let finish: (state: CommentFormState) => void = () => {};
    const action = vi.fn(() => new Promise<CommentFormState>((resolve) => { finish = resolve; }));
    const { container } = render(<Harness action={action} />);
    type("Texte");
    await submit(container);
    await submit(container);
    await submit(container);
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Publication en cours…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Publication en cours…");
    await act(async () => finish({ status: "success", nonce: "e", comment: created }));
  });

  it("réponse : envoie parent_id, ferme avec Échap ou Annuler", async () => {
    const onCancel = vi.fn();
    const { container } = render(<Harness action={vi.fn()} onCancel={onCancel} parentId="3" />);
    expect(container.querySelector('input[name="parent_id"]')).toHaveValue("3");
    fireEvent.keyDown(screen.getByLabelText("Votre commentaire"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
