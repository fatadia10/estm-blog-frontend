import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const tokens = readFileSync(path.resolve(import.meta.dirname, "tokens.css"), "utf8");
const token = (name: string) => {
  const match = tokens.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!match) throw new Error(`Token absent : ${name}`);
  return match[1];
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("contraste AA des tokens « Le tableau »", () => {
  const board = token("--color-canvas");
  const chalk = token("--color-text");
  const yellow = token("--color-accent");
  const gray = token("--color-text-muted");

  it("garde la palette imposée, sans autre couleur", () => {
    expect([board, chalk, yellow, gray].map((value) => value.toLowerCase())).toEqual(["#18342b", "#f2f0e8", "#e9d27a", "#b9c7bf"]);
    const colors = tokens.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    expect(new Set(colors.map((value) => value.toLowerCase()))).toEqual(new Set(["#18342b", "#f2f0e8", "#e9d27a", "#b9c7bf"]));
  });

  it("craie, craie jaune et craie grise sur le vert : texte d'au moins 4,5 pour 1", () => {
    for (const [name, color] of [["craie", chalk], ["craie jaune", yellow], ["craie grise", gray]]) {
      expect(contrast(color, board), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("traits, flèche et contour de focus (craie jaune ou craie) sur le vert : au moins 3 pour 1", () => {
    expect(contrast(yellow, board)).toBeGreaterThanOrEqual(3);
    expect(contrast(chalk, board)).toBeGreaterThanOrEqual(3);
    expect(contrast(gray, board)).toBeGreaterThanOrEqual(3);
  });
});
