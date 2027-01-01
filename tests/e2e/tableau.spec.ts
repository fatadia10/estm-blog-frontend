import { expect, test, type Page } from "@playwright/test";

const API = "http://127.0.0.1:3101";
const setMode = (mode: "ok" | "down" | "slow") => fetch(`${API}/__mode/${mode}`, { method: "POST" });

test.beforeEach(() => setMode("ok"));
test.afterAll(() => setMode("ok"));

const CHALK = "rgb(242, 240, 232)";
const YELLOW = "rgb(233, 210, 122)";
const BOARD = "rgb(24, 52, 43)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const READING_ORDER = [
  "Premier commentaire synthétique.",
  "Réponse synthétique de niveau 1.",
  "Réponse de niveau 2, au même décalage que le niveau 1.",
  "Réponse de niveau 3, sans décalage supplémentaire.",
  "Seconde réponse au premier commentaire.",
  "Second commentaire racine",
];

const commentItems = (page: Page) => page.getByRole("list", { name: "Commentaires" }).getByRole("listitem");

/** Aucun élément visible ne doit dépasser le bord droit de la fenêtre. */
async function expectNothingOverflows(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("body *")]
      .filter((element) => !(element instanceof SVGElement))
      .filter((element) => element.getBoundingClientRect().right > width + 0.5)
      .map((element) => `${element.tagName}.${element.className}`);
    return { scroll: document.documentElement.scrollWidth - width, offenders };
  });
  expect(overflow.scroll).toBeLessThanOrEqual(0);
  expect(overflow.offenders).toEqual([]);
}

test("TB-05 TB-07 les commentaires suivent l'ordre de lecture et disent à qui ils répondent", async ({ page }) => {
  await page.goto("/topics/25");
  const items = commentItems(page);
  await expect(items).toHaveCount(6);
  const texts = await items.allInnerTexts();
  READING_ORDER.forEach((expected, index) => expect(texts[index]).toContain(expected));
  expect(texts[1]).toContain("Autre Membre répond à Auteur Synthétique");
  expect(texts[2]).toContain("Auteur Synthétique répond à Autre Membre");
  expect(texts[3]).toContain("Autre Membre répond à Auteur Synthétique");
  expect(texts[4]).toContain("Troisième Membre répond à Auteur Synthétique");
  expect(texts[0]).not.toContain("répond à");
  expect(texts[5]).not.toContain("répond à");
});

test("TB-05 les réponses sont en craie jaune, en retrait, avec une flèche dessinée ; les autres en craie", async ({ page }) => {
  await page.goto("/topics/25");
  await expect(commentItems(page)).toHaveCount(6);
  const rows = await commentItems(page).evaluateAll((nodes) =>
    nodes.map((node) => ({
      color: getComputedStyle(node).color,
      left: Math.round(node.getBoundingClientRect().left),
      arrows: node.querySelectorAll("svg path").length,
      handwriting: getComputedStyle(node.querySelector("p:last-child")!).fontFamily,
    })));
  expect(rows[0].color).toBe(CHALK);
  expect(rows[5].color).toBe(CHALK);
  for (const index of [1, 2, 3, 4]) {
    expect(rows[index].color).toBe(YELLOW);
    expect(rows[index].left).toBeGreaterThan(rows[0].left);
    expect(rows[index].arrows).toBeGreaterThan(0);
  }
  expect(rows[0].arrows).toBeLessThanOrEqual(1); // le trait de séparation seulement, jamais de flèche
  for (const row of rows) expect(row.handwriting).toMatch(/Caveat/i);
});

test("TB-06 au-delà de deux niveaux, aucun retrait supplémentaire", async ({ page }) => {
  await page.goto("/topics/25");
  const items = commentItems(page);
  await expect(items).toHaveCount(6);
  const lefts = await items.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().left)));
  expect(lefts[1]).toBeGreaterThan(lefts[0]);
  expect(lefts[2]).toBe(lefts[1]);
  expect(lefts[3]).toBe(lefts[1]);
  expect(lefts[4]).toBe(lefts[1]);
  expect(lefts[5]).toBe(lefts[0]);
});

test("TB-06 parent inconnu, auto-référence, valeur invalide, autre sujet et cycle ne font rien planter", async ({ page }) => {
  await page.goto("/topics/23");
  const items = commentItems(page);
  await expect(items).toHaveCount(7);
  const lefts = await items.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().left)));
  // Six premiers (racine, orphelin, auto-référence, invalide, autre sujet, début de cycle) à plat ; seule la seconde moitié du cycle est une réponse.
  const texts = await items.allInnerTexts();
  expect(texts.filter((text) => text.includes("répond à"))).toHaveLength(1);
  expect(texts[6]).toContain("Auteur Synthétique répond à Troisième Membre");
  expect(new Set(lefts.slice(0, 6)).size).toBe(1);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("TB-13 aucun bouton Répondre n'est proposé", async ({ page }) => {
  await page.goto("/topics/25");
  await expect(page.getByRole("heading", { level: 2, name: "Commentaires" })).toBeVisible();
  await expect(page.getByRole("button", { name: /répondre/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /répondre/i })).toHaveCount(0);
});

test("TB-08 les titres et les traits s'écrivent, et l'animation est coupée en mouvement réduit", async ({ page }) => {
  const names = () =>
    page.evaluate(() => ({
      title: getComputedStyle(document.querySelector("h1, h2")!).animationName,
      stroke: getComputedStyle(document.querySelector("svg")!).animationName,
      underline: getComputedStyle(document.querySelector("article svg")!).animationName,
    }));

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const animated = await names();
  expect(animated.title).not.toBe("none");
  expect(animated.stroke).not.toBe("none");
  expect(animated.underline).not.toBe("none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  expect(await names()).toEqual({ title: "none", stroke: "none", underline: "none" });

  await page.goto("/topics/25");
  await expect(commentItems(page)).toHaveCount(6);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("li svg")!).animationName)).toBe("none");
});

test("TB-04 les sujets sont numérotés et le plus récent est souligné d'un trait de craie jaune sans toucher le titre", async ({ page }) => {
  await page.goto("/");
  const articles = page.getByRole("article");
  await expect(articles).toHaveCount(20);
  const numbers = await articles.evaluateAll((nodes) => nodes.slice(0, 3).map((node) => node.querySelector('span[aria-hidden="true"]')?.textContent));
  expect(numbers).toEqual(["1", "2", "3"]);

  const rows = await articles.evaluateAll((nodes) =>
    nodes.slice(0, 2).map((node) => {
      const link = node.querySelector("h3 a")!.getBoundingClientRect();
      const stroke = node.querySelector("svg");
      const box = stroke?.getBoundingClientRect();
      const next = node.querySelector("h3 + * + *, h3 + div + *")?.getBoundingClientRect();
      return {
        size: parseFloat(getComputedStyle(node.querySelector("h3")!).fontSize),
        hasUnderline: stroke !== null,
        color: stroke ? getComputedStyle(stroke.querySelector("path")!).stroke : "",
        gapBelowText: box ? box.top - link.bottom : null,
        insideColumn: box ? box.left >= link.left - 1 && box.right <= document.documentElement.clientWidth : null,
        nextAfterStroke: box && next ? next.top - box.bottom : null,
      };
    }));
  expect(rows[0].hasUnderline).toBe(true);
  expect(rows[0].color).toBe(YELLOW);
  expect(rows[0].gapBelowText).toBeGreaterThanOrEqual(0); // sous la dernière ligne du titre, jamais dessus
  expect(rows[0].insideColumn).toBe(true);
  expect(rows[0].nextAfterStroke).toBeGreaterThanOrEqual(0);
  expect(rows[1].hasUnderline).toBe(false);
  expect(rows[0].size).toBeGreaterThan(rows[1].size);
});

test.describe("TB-04 titre long du sujet récent à 360 px", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("le trait jaune reste sous le titre sur plusieurs lignes, sans débordement", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article").first()).toBeVisible();
    // Contenu de test local uniquement : un titre long réécrit dans le DOM, aucune donnée du site n'est modifiée.
    await page.locator("article h3 a").first().evaluate((link) => {
      link.textContent = "Navigation privée : le grand mensonge que personne ne vous a jamais expliqué sur votre campus";
    });
    const box = await page.getByRole("article").first().evaluate((node) => {
      const link = node.querySelector("h3 a")!;
      const text = link.getBoundingClientRect();
      const lines = text.height / parseFloat(getComputedStyle(link).fontSize);
      const stroke = node.querySelector("svg")!.getBoundingClientRect();
      const neighbour = node.nextElementSibling ?? node.parentElement!.nextElementSibling;
      return { lines, gap: stroke.top - text.bottom, right: stroke.right, width: document.documentElement.clientWidth, neighbourTop: neighbour?.getBoundingClientRect().top ?? null, strokeBottom: stroke.bottom };
    });
    expect(box.lines).toBeGreaterThanOrEqual(2); // hauteur du titre ≥ 2 fois sa taille de police : au moins deux lignes
    expect(box.gap).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(box.width);
    if (box.neighbourTop !== null) expect(box.neighbourTop).toBeGreaterThanOrEqual(box.strokeBottom);
    await expectNothingOverflows(page);
  });
});

test("TB-15 titres des sujets : aucun soulignement au repos, soulignés au survol et au focus clavier", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("article").nth(1).getByRole("link");
  await expect(link).toBeVisible();
  const decoration = () => link.evaluate((element) => getComputedStyle(element).textDecorationLine);
  expect(await decoration()).toBe("none");
  await link.hover();
  expect(await decoration()).toContain("underline");
  await page.mouse.move(0, 0);
  expect(await decoration()).toBe("none");
  await page.keyboard.press("Tab"); // lien d'évitement
  await page.keyboard.press("Tab"); // « Se connecter » (compte du visiteur, ajouté au lot 2)
  await page.keyboard.press("Tab"); // premier sujet
  await page.keyboard.press("Tab"); // deuxième sujet
  await expect(link).toBeFocused();
  expect(await decoration()).toContain("underline");
  const outline = await link.evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: parseFloat(getComputedStyle(element).outlineWidth), color: getComputedStyle(element).outlineColor }));
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThanOrEqual(2);
  expect(outline.color).toBe(YELLOW);
});

test("TB-16 en-tête : « Blog officiel » aérée sous « ESTM », « Catégories » sans « fixes »", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/ESTM\s*Blog officiel$/);
  await expect(page.getByText("Blog officiel de l’ESTM")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Catégories", exact: true })).toBeVisible();
  await expect(page.getByText("Catégories fixes")).toHaveCount(0);
  const gap = await page.evaluate(() => {
    const [estm, subtitle] = [...document.querySelectorAll("h1 span")].map((node) => node.getBoundingClientRect());
    return subtitle.top - estm.bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(16);
  await expect(page.locator("h1 a")).toHaveCount(0); // sur l'accueil, « ESTM » est le titre, non cliquable
});

test("TB-17 pages de sujet : grand « ESTM » plus petit que l'accueil, cliquable vers l'accueil, h1 = titre du sujet", async ({ page }) => {
  await page.goto("/");
  const homeSize = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("h1 span")!).fontSize));
  for (const path of ["/topics/25", "/topics/999999"]) {
    await page.goto(path);
    const link = page.getByRole("link", { name: "ESTM, retour à l’accueil" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/^ESTM$/);
    await expect(page.locator("main")).toHaveCount(1);
    const size = await link.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(size).toBeLessThan(homeSize);
    expect(size).toBeGreaterThanOrEqual(48);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  // Ordre de lecture : lien d'évitement, ESTM, « Se connecter » (lot 2), retour, puis le sujet.
  await page.goto("/topics/25");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /aller au contenu/i })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "ESTM, retour à l’accueil" })).toBeFocused();
  expect(await page.getByRole("link", { name: "ESTM, retour à l’accueil" }).evaluate((element) => getComputedStyle(element).outlineColor)).toBe(YELLOW);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Compte" }).getByRole("link", { name: "Se connecter" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /retour aux sujets/i })).toBeFocused();
  await page.getByRole("link", { name: "ESTM, retour à l’accueil" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("TB-01 TB-03 la palette du tableau et les polices Caveat et DM Sans", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const style = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return {
      background: body.backgroundColor,
      color: body.color,
      heading: getComputedStyle(document.querySelector("h1")!).fontFamily,
      text: getComputedStyle(document.querySelector("article p")!).fontFamily,
      estm: parseFloat(getComputedStyle(document.querySelector("h1 span")!).fontSize),
    };
  });
  expect(style.background).toBe(BOARD);
  expect(style.color).toBe(CHALK);
  expect(style.heading).toMatch(/Caveat/i);
  expect(style.text).toMatch(/DM Sans/i);
  expect(style.heading).not.toMatch(/Cormorant/i);
  expect(style.estm).toBeGreaterThanOrEqual(96);
});

test("TB-01 seules les quatre couleurs de craie sont utilisées à l'écran", async ({ page }) => {
  const allowed = new Set([BOARD, CHALK, YELLOW, "rgb(185, 199, 191)", TRANSPARENT]);
  for (const path of ["/", "/topics/25", "/connexion"]) {
    await page.goto(path);
    await expect(page.locator("main h1, main article").first()).toBeVisible();
    const used = await page.evaluate(() => {
      const colors = new Map<string, string>();
      // L'indicateur du serveur de développement de Next.js (nextjs-portal) n'appartient pas au site.
      for (const element of document.querySelectorAll("body, body *:not(nextjs-portal, nextjs-portal *)")) {
        const style = getComputedStyle(element);
        const where = `${element.tagName}.${element.className}`;
        colors.set(style.color, where);
        colors.set(style.backgroundColor, where);
        if (parseFloat(style.borderTopWidth) > 0) colors.set(style.borderTopColor, where);
        if (element instanceof SVGElement) colors.set(style.stroke.replace(/^none$/, "rgba(0, 0, 0, 0)"), where);
      }
      return [...colors];
    });
    for (const [color, where] of used) expect(allowed.has(color), `${path} : ${color} (${where})`).toBe(true);
  }
});

test("TB-02 aucun cadre, ombre ni fond autour des sujets et des commentaires ; pas de point coloré de catégorie", async ({ page }) => {
  for (const [path, selector] of [["/", "article"], ["/topics/25", "section[aria-labelledby='comments-heading'] li"]] as const) {
    await page.goto(path);
    await expect(page.locator(selector).first()).toBeVisible();
    const boxes = await page.locator(selector).evaluateAll((nodes) =>
      nodes.flatMap((node) => [node, ...node.querySelectorAll("*")]).map((node) => {
        const style = getComputedStyle(node);
        return [style.borderTopWidth, style.borderLeftWidth, style.boxShadow, style.backgroundColor, node.tagName];
      }));
    for (const [top, left, shadow, background, tag] of boxes) {
      expect(top, tag).toBe("0px");
      expect(left, tag).toBe("0px");
      expect(shadow, tag).toBe("none");
      expect(background, tag).toBe("rgba(0, 0, 0, 0)");
    }
  }
  await page.goto("/");
  const navigationBoxes = await page.getByRole("navigation", { name: "Catégories" }).evaluate((nav) =>
    [...nav.querySelectorAll("*")].filter((node) => getComputedStyle(node).backgroundColor !== "rgba(0, 0, 0, 0)").length);
  expect(navigationBoxes).toBe(0);
});

test("TB-09 liste vide, erreur, chargement et introuvable : quatre affichages distincts, même identité", async ({ page }) => {
  const shapes: string[] = [];
  const shapeOf = (state: string) => page.locator(`[data-state="${state}"] svg path`).getAttribute("d");

  await page.goto("/topics/24");
  await expect(page.locator('[data-state="empty"]')).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  shapes.push((await shapeOf("empty")) ?? "");

  await page.goto("/topics/999999");
  await expect(page.locator('[data-state="not-found"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /introuvable/i })).toBeVisible();
  shapes.push((await shapeOf("not-found")) ?? "");

  await setMode("down");
  await page.goto("/");
  await expect(page.locator('[data-state="error"]')).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  shapes.push((await shapeOf("error")) ?? "");

  await setMode("slow");
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator('[data-state="loading"]')).toBeVisible();
  shapes.push((await shapeOf("loading")) ?? "");

  expect(new Set(shapes).size).toBe(4);
  const colors = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(colors).toBe(BOARD);
});

for (const width of [360, 375]) {
  test.describe(`TB-12 ${width} px`, () => {
    test.use({ viewport: { width, height: 740 } });

    for (const path of ["/", "/topics/25", "/topics/23", "/topics/24", "/topics/999999"]) {
      test(`rien ne dépasse sur ${path}`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("main")).toBeVisible();
        await expectNothingOverflows(page);
      });
    }

    test("rien ne dépasse sur l'erreur de service", async ({ page }) => {
      await setMode("down");
      await page.goto("/topics/25");
      await expect(page.locator("main").getByRole("alert")).toBeVisible();
      await expectNothingOverflows(page);
    });
  });
}

test.describe("TB-14 cibles d'au moins 44 px sur téléphone", () => {
  test.use({ viewport: { width: 360, height: 740 } });
  const heights = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));

  test("accueil : sujets et lien d'évitement", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("article").first()).toBeVisible();
    for (const height of await heights(page, "article h3 a")) expect(height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /aller au contenu/i })).toBeFocused();
    for (const height of await heights(page, "header a:focus")) expect(height).toBeGreaterThanOrEqual(44);
  });

  test("sujet : retour et « ESTM »", async ({ page }) => {
    await page.goto("/topics/25");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const height of await heights(page, "main a")) expect(height).toBeGreaterThanOrEqual(44);
    for (const height of await heights(page, "header a:not(:first-child)")) expect(height).toBeGreaterThanOrEqual(44);
  });

  test("erreur : Réessayer ; introuvable : retour", async ({ page }) => {
    await setMode("down");
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
    for (const height of await heights(page, "main button")) expect(height).toBeGreaterThanOrEqual(44);
    await setMode("ok");
    await page.goto("/topics/999999");
    await expect(page.getByRole("link", { name: /revenir aux sujets/i })).toBeVisible();
    for (const height of await heights(page, "main a")) expect(height).toBeGreaterThanOrEqual(44);
  });
});

test("TB-11 le focus (craie jaune) est visible dans l'ordre du DOM, y compris sur Réessayer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const visited: string[] = [];
  for (let step = 0; step < 5; step += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      return { text: element.textContent?.trim() ?? "", outlineStyle: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth), outlineColor: style.outlineColor };
    });
    expect(focus.outlineStyle).not.toBe("none");
    expect(focus.outlineWidth).toBeGreaterThanOrEqual(2);
    expect(focus.outlineColor).toBe(YELLOW);
    visited.push(focus.text);
  }
  expect(visited[0]).toMatch(/aller au contenu/i);
  expect(visited.slice(1)).toEqual(["Se connecter", "Sujet synthétique 25", "Sujet synthétique 24", "Sujet synthétique 23"]);

  await setMode("down");
  await page.goto("/");
  const retry = page.getByRole("button", { name: "Réessayer" });
  await retry.focus();
  expect(await retry.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
});

test("TB-07 une seule h1 et un seul main par page", async ({ page }) => {
  for (const path of ["/", "/topics/25", "/topics/24", "/topics/999999"]) {
    await page.goto(path);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  }
});
