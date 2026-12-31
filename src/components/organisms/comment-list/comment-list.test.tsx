import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Comment } from "@/domain/blog";
import { CommentList } from "./comment-list";

const comment = (id: string, parentId: string | null, name = `Auteur ${id}`): Comment => ({
  id,
  topicId: "1",
  author: { id: `a${id}`, displayName: name },
  body: `Texte du commentaire ${id}`,
  parentId,
  publishedAt: `2026-12-01T10:0${id}:00Z`,
});

describe("CommentList", () => {
  it("affiche chaque commentaire avec son auteur et « X répond à Y » pour une réponse", () => {
    render(<CommentList comments={[comment("1", null), comment("2", "1")]} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).not.toHaveTextContent("répond à");
    expect(items[1]).toHaveTextContent("Auteur 2 répond à Auteur 1");
    expect(screen.getByText("Texte du commentaire 2")).toBeInTheDocument();
  });

  it("dessine une flèche seulement devant les réponses", () => {
    render(<CommentList comments={[comment("1", null), comment("2", "1")]} />);
    const [root, reply] = screen.getAllByRole("listitem");
    expect(root.querySelector("svg path")).toBeNull();
    expect(reply.querySelector("svg path")).not.toBeNull();
  });

  it("garde l'ordre de lecture : un commentaire suivi de ses réponses", () => {
    render(<CommentList comments={[comment("1", null), comment("3", null), comment("2", "1")]} />);
    const bodies = screen.getAllByRole("listitem").map((item) => within(item).getByText(/Texte du commentaire/).textContent);
    expect(bodies).toEqual(["Texte du commentaire 1", "Texte du commentaire 2", "Texte du commentaire 3"]);
  });

  it("ne propose aucun bouton Répondre", () => {
    render(<CommentList comments={[comment("1", null), comment("2", "1")]} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/^répondre$/i)).not.toBeInTheDocument();
  });

  it("affiche un parent inconnu à plat, sans « répond à »", () => {
    render(<CommentList comments={[comment("2", "999")]} />);
    expect(screen.getByRole("listitem")).not.toHaveTextContent("répond à");
  });

  it("affiche un message distinct quand il n'y a aucun commentaire", () => {
    render(<CommentList comments={[]} />);
    expect(screen.getByText(/aucun commentaire/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
