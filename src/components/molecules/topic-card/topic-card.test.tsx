import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { demoTopics } from "@/data/demo-content";
import { TopicCard } from "./topic-card";

describe("TopicCard", () => {
  it("n'a qu'un lien, vers le sujet, qu'il soit en grand ou non", () => {
    for (const featured of [true, false]) {
      const { unmount } = render(<TopicCard featured={featured} topic={demoTopics[0]} />);
      expect(screen.getAllByRole("link")).toHaveLength(1);
      expect(screen.getByRole("link")).toHaveAttribute("href", `/topics/${demoTopics[0].id}`);
      unmount();
    }
  });

  it("numérote le sujet de façon décorative et n'affiche aucune couleur de catégorie", () => {
    const { container } = render(<TopicCard number={3} topic={demoTopics[0]} />);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent("3");
    expect(container.querySelector("[style]")).toBeNull();
    expect(screen.getByText(demoTopics[0].category.name)).toBeInTheDocument();
  });
});
