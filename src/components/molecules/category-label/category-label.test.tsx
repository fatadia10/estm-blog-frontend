import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryLabel } from "./category-label";

describe("CategoryLabel", () => {
  it("affiche le nom seul, sans point ni marque colorée", () => {
    const { container } = render(<CategoryLabel name="Actualités ESTM" />);
    expect(screen.getByText("Actualités ESTM")).toBeInTheDocument();
    expect(container.querySelector("span, svg, [style]")).toBeNull();
  });
});
