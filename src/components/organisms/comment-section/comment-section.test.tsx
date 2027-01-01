import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Comment } from "@/domain/blog";
import type { CommentFormState } from "@/features/comments/comment-state";
import { ANNOUNCEMENT_DURATION_MS, CommentSection } from "./comment-section";

const comment = (id: string, parentId: string | null, body: string, name = "Auteur"): Comment => ({ id, topicId: "25", author: { id: id, displayName: name }, body, parentId, publishedAt: `2027-01-01T10:0${id}:00Z` });
const base = [comment("1", null, "Premier"), comment("2", "1", "Réponse", "Autre")];
const idle = vi.fn(async (): Promise<CommentFormState> => ({ status: "idle" }));

const view = (overrides: Partial<Parameters<typeof CommentSection>[0]> = {}) =>
  render(<CommentSection account={{ kind: "member", displayName: "Moi" }} initialComments={base} liveUpdates={false} loginHref="/connexion?next=%2Ftopics%2F25" publishAction={idle} topicId="25" {...overrides} />);

beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
afterEach(() => vi.useRealTimers());

describe("CommentSection", () => {
  it("visiteur : aucune action d'écriture, une seule invitation à se connecter avec retour au sujet", () => {
    view({ account: { kind: "anonymous" } });
    expect(screen.queryByRole("button", { name: /répondre/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getAllByText("Connectez-vous pour participer.")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?next=%2Ftopics%2F25");
  });

  it("compte indisponible : dit que la publication est impossible, sans formulaire", () => {
    view({ account: { kind: "unavailable" } });
    expect(screen.getByText(/publication est impossible/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("membre : formulaire « Votre commentaire » et un « Répondre à <nom> » par commentaire", () => {
    view();
    expect(screen.getByLabelText("Votre commentaire")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Répondre à Auteur" })).toHaveTextContent("Répondre");
    expect(screen.getByRole("button", { name: "Répondre à Autre" })).toBeInTheDocument();
  });

  it("ouvre un formulaire de réponse sous son commentaire, avec le focus ; un second formulaire ferme le premier sans perdre le texte", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Répondre à Auteur" }));
    const first = screen.getByLabelText("Votre réponse à Auteur");
    expect(first).toHaveFocus();
    expect(first.closest("li")).toBe(screen.getByText("Premier").closest("li"));
    fireEvent.change(first, { target: { value: "Brouillon non envoyé" } });
    fireEvent.click(screen.getByRole("button", { name: "Répondre à Autre" }));
    expect(screen.queryByLabelText("Votre réponse à Auteur")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Votre réponse à Autre")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Répondre à Auteur" }));
    expect(screen.getByLabelText("Votre réponse à Auteur")).toHaveValue("Brouillon non envoyé");
  });

  it("Annuler ramène le focus sur « Répondre »", () => {
    view();
    const button = screen.getByRole("button", { name: "Répondre à Auteur" });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("publie une réponse : apparaît sous son parent avec « répond à », est annoncée et reçoit le focus", async () => {
    const created = comment("5", "1", "Ma réponse", "Moi");
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "success", nonce: "n", comment: created }));
    const { container } = view({ publishAction: action });
    fireEvent.click(screen.getByRole("button", { name: "Répondre à Auteur" }));
    fireEvent.change(screen.getByLabelText("Votre réponse à Auteur"), { target: { value: "Ma réponse" } });
    await act(async () => { fireEvent.submit(container.querySelector("form[novalidate] input[name=parent_id]")!.closest("form")!); });
    const item = screen.getByText("Ma réponse").closest("li")!;
    expect(item).toHaveTextContent(/Moi\s*répond à\s*Auteur/);
    expect(screen.getByText("Votre réponse est publiée.")).toHaveAttribute("role", "status");
    expect(item).toHaveFocus();
    expect(screen.queryByLabelText("Votre réponse à Auteur")).not.toBeInTheDocument();
  });

  it("« Votre commentaire est publié. » est annoncé (role=status) puis disparaît après quelques secondes, minuteur nettoyé", async () => {
    vi.useFakeTimers();
    const created = comment("6", null, "Nouveau", "Moi");
    let count = 0;
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "success", nonce: `n${(count += 1)}`, comment: { ...created, id: String(10 + count) } }));
    const { container, unmount } = view({ publishAction: action });
    fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: "Nouveau" } });
    await act(async () => { fireEvent.submit(container.querySelector("form")!); });
    expect(screen.getByText("Votre commentaire est publié.")).toHaveAttribute("role", "status");
    expect(ANNOUNCEMENT_DURATION_MS).toBeGreaterThanOrEqual(5_000);
    await act(async () => { await vi.advanceTimersByTimeAsync(ANNOUNCEMENT_DURATION_MS - 1); });
    expect(screen.getByText("Votre commentaire est publié.")).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(screen.queryByText("Votre commentaire est publié.")).not.toBeInTheDocument();
    const afterExpiry = vi.getTimerCount();
    fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: "Encore" } });
    await act(async () => { fireEvent.submit(container.querySelector("form")!); });
    expect(vi.getTimerCount()).toBeGreaterThan(afterExpiry); // nouveau message : nouveau minuteur
    unmount();
    expect(vi.getTimerCount()).toBeLessThanOrEqual(afterExpiry); // démonté : le minuteur du message est annulé
  });

  it("le message disparaît dès qu'un nouvel envoi démarre, et un second message a sa propre durée", async () => {
    vi.useFakeTimers();
    let release: (state: CommentFormState) => void = () => {};
    let first = true;
    const action = vi.fn((): Promise<CommentFormState> => {
      if (first) { first = false; return Promise.resolve({ status: "success", nonce: "n1", comment: comment("6", null, "Un", "Moi") }); }
      return new Promise((resolve) => { release = resolve; });
    });
    const { container } = view({ publishAction: action });
    fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: "Un" } });
    await act(async () => { fireEvent.submit(container.querySelector("form")!); });
    expect(screen.getByText("Votre commentaire est publié.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: "Deux" } });
    await act(async () => { fireEvent.submit(container.querySelector("form")!); });
    expect(screen.queryByText("Votre commentaire est publié.")).not.toBeInTheDocument(); // envoi en cours : ancien message retiré
    await act(async () => { release({ status: "success", nonce: "n2", comment: comment("7", null, "Deux", "Moi") }); });
    expect(screen.getByText("Votre commentaire est publié.")).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(ANNOUNCEMENT_DURATION_MS); });
    expect(screen.queryByText("Votre commentaire est publié.")).not.toBeInTheDocument();
  });

  it("session expirée à la publication : le formulaire, le message et le texte restent même si le site repasse à « déconnecté »", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({ status: "error", nonce: "x", kind: "session-expired", message: "Votre session a expiré.", draft: "Mon texte" }));
    const { container, rerender } = view({ publishAction: action });
    fireEvent.change(screen.getByLabelText("Votre commentaire"), { target: { value: "Mon texte" } });
    await act(async () => { fireEvent.submit(container.querySelector("form")!); });
    // Le serveur a effacé le cookie : la page est redessinée pour un visiteur.
    rerender(<CommentSection account={{ kind: "anonymous" }} initialComments={base} liveUpdates={false} loginHref="/connexion?next=%2Ftopics%2F25" publishAction={action} topicId="25" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Votre session a expiré.");
    expect(screen.getByLabelText("Votre commentaire")).toHaveValue("Mon texte");
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?next=%2Ftopics%2F25");
  });

  it("dit honnêtement que la mise à jour automatique est absente quand le serveur n'a pas de clé", () => {
    view({ liveUpdates: false });
    expect(screen.getByText(/apparaissent après un rechargement/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("ajoute les nouveaux commentaires reçus par la relecture, sans doublon", async () => {
    vi.useFakeTimers();
    const incoming = [...base, comment("8", null, "Arrivé pendant la lecture", "Quelqu’un")];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ status: "ok", comments: incoming }), { status: 200 })));
    view({ liveUpdates: true, pollIntervalMs: 1000 });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.getByText("Arrivé pendant la lecture")).toBeInTheDocument();
    expect(screen.getAllByText("Premier")).toHaveLength(1);
    vi.useRealTimers();
  });
});
