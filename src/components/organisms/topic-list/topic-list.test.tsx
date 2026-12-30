import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { demoTopics } from "@/data/demo-content";
import { TopicList } from "./topic-list";

describe("TopicList", () => {
  it("rend un lien accessible vers l'adresse numérique de chaque sujet", () => {
    render(<TopicList topics={demoTopics} />);

    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(screen.getByRole("link", { name: /forum estm/i })).toHaveAttribute("href", "/topics/topic-1");
  });

  it("affiche catégorie et auteur sans compteur de commentaires", () => {
    render(<TopicList topics={demoTopics.slice(0, 1)} />);

    expect(screen.getByText("Actualités ESTM")).toBeInTheDocument();
    expect(screen.getByText(/Par Arona/)).toBeInTheDocument();
    expect(screen.queryByText(/commentaire/i)).not.toBeInTheDocument();
  });

  it("rend un état vide explicite, distinct d'une erreur", () => {
    render(<TopicList topics={[]} />);

    expect(screen.getByText(/aucun sujet/i)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
