import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { demoTopics } from "@/data/demo-content";
import { TopicDetail } from "./topic-detail";

describe("TopicDetail", () => {
  it("affiche titre, texte complet, catégorie, auteur et retour à la liste", () => {
    const topic = demoTopics[0];
    render(<TopicDetail topic={topic} comments={[]} />);
    expect(screen.getByRole("heading", { level: 1, name: topic.title })).toBeInTheDocument();
    expect(screen.getByText(topic.body)).toBeInTheDocument();
    expect(screen.getByText(topic.category.name)).toBeInTheDocument();
    expect(screen.getByText(/Publié par Arona/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /retour aux sujets/i })).toHaveAttribute("href", "/");
  });
});
