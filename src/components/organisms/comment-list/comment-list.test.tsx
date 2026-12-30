import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Comment } from "@/domain/blog";
import { CommentList } from "./comment-list";

const comment = (id: string, parentId: string | null): Comment => ({
  id,
  topicId: "1",
  author: { id: "7", displayName: "Auteur synthétique" },
  body: `Texte du commentaire ${id}`,
  parentId,
  publishedAt: "2026-12-01T10:00:00Z",
});

describe("CommentList", () => {
  it("affiche tous les commentaires à plat avec leur auteur", () => {
    render(<CommentList comments={[comment("1", null), comment("2", "1")]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getAllByText(/Auteur synthétique/)).toHaveLength(2);
    expect(screen.getByText("Texte du commentaire 2")).toBeInTheDocument();
  });

  it("affiche un message distinct quand il n'y a aucun commentaire", () => {
    render(<CommentList comments={[]} />);
    expect(screen.getByText(/aucun commentaire/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
