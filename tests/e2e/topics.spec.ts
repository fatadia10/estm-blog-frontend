import { expect, test, type Page } from "@playwright/test";

const API = "http://127.0.0.1:3101";
const setMode = (mode: "ok" | "down" | "slow") => fetch(`${API}/__mode/${mode}`, { method: "POST" });

test.beforeEach(() => setMode("ok"));
test.afterAll(() => setMode("ok"));

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("le lien d'evitement place le focus sur le contenu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  await page.keyboard.press("Tab");

  const skipLink = page.getByRole("link", { name: /aller au contenu/i });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.locator("#contenu")).toBeFocused();
  await expect(page).toHaveURL(/#contenu$/);
});

test("L1-01 L1-05 L1-06 l'accueil montre au plus 20 sujets récents sans username", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /blog officiel/i })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(20);
  await expect(page.getByRole("article").first().getByRole("link")).toHaveText("Sujet synthétique 25");
  await expect(page.getByRole("article").first()).toContainText("Par Auteur Synthétique");
  await expect(page.getByRole("navigation", { name: "Catégories" }).getByRole("listitem")).toHaveCount(8);
  await expect(page.getByText("Sujet synthétique 5", { exact: true })).toHaveCount(0);
  expect(await page.content()).not.toContain("identifiant-technique-secret");
  await expectNoHorizontalScroll(page);
});

test("L1-02 L1-03 le détail affiche le texte complet et les commentaires, même après rechargement", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sujet synthétique 25" }).click();
  await expect(page).toHaveURL(/\/topics\/25$/);
  for (const visit of [() => Promise.resolve(), () => page.reload()]) {
    await visit();
    await expect(page.getByRole("heading", { level: 1, name: "Sujet synthétique 25" })).toBeVisible();
    await expect(page.getByText("Fin du texte complet.", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /commentaires/i })).toBeVisible();
    await expect(page.getByText("Premier commentaire synthétique.")).toBeVisible();
    await expect(page.getByText("Réponse synthétique de niveau 1.")).toBeVisible();
    await expect(page.getByText("Autre Membre").first()).toBeVisible();
  }
  expect(await page.content()).not.toContain("identifiant-technique-secret");
  await expectNoHorizontalScroll(page);
});

test("L1-03 un sujet sans commentaire affiche un message distinct d'une erreur", async ({ page }) => {
  await page.goto("/topics/24");
  await expect(page.getByText("Aucun commentaire pour le moment.")).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("L1-04 un sujet inconnu ou un numéro invalide donne la page introuvable", async ({ page }) => {
  for (const path of ["/topics/999999", "/topics/sujet-inconnu", "/topics/1.5"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: /introuvable/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /revenir aux sujets/i })).toBeVisible();
    await expect(page.getByText(/error|exception|stack/i)).toHaveCount(0);
  }
});

test("L1-07 service en panne : erreur claire avec Réessayer, puis reprise, jamais de faux sujets", async ({ page }) => {
  await setMode("down");
  await page.goto("/");
  await expect(page.locator("main").getByRole("alert")).toContainText(/indisponibles/i);
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByText(/Forum ESTM|Arona|démonstration/i)).toHaveCount(0);

  await page.goto("/topics/25");
  await expect(page.locator("main").getByRole("alert")).toContainText(/indisponible/i);
  await expect(page.getByText("Sujet synthétique 25")).toHaveCount(0);

  await setMode("ok");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sujet synthétique 25" })).toBeVisible();
});

test("L1-09 un état de chargement distinct est visible pendant l'attente", async ({ page }) => {
  await setMode("slow");
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("status")).toContainText(/chargement/i);
  await expect(page.getByRole("article").first()).toBeVisible({ timeout: 10_000 });
});

test("L1-13 la liste et le détail se parcourent au clavier avec un focus visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const firstLink = page.getByRole("article").first().getByRole("link");
  await firstLink.focus();
  await expect(firstLink).toBeFocused();
  const outline = await firstLink.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(outline).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Sujet synthétique 25" })).toBeVisible();
  await page.getByRole("link", { name: /retour aux sujets/i }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
});
