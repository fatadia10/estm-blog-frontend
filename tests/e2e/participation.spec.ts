import { expect as baseExpect, test, type Page } from "@playwright/test";
import { FAKE_KEY, PWD_A, PWD_B, PWD_C } from "../support/fake-credentials.mjs";

// Lots 3 et 4 : commenter, répondre, mise à jour automatique. Fausse API, comptes, jetons et clé SYNTHÉTIQUES seulement.
const API = "http://127.0.0.1:3101";
const SITE = "http://127.0.0.1:3100";
const A = { email: "membre.a@exemple.invalid", password: PWD_A, name: "Membre Synthétique A" };
const B = { email: "membre.b@exemple.invalid", password: PWD_B, name: "Membre Synthétique B" };
const LONG = { email: "membre.long@exemple.invalid", password: PWD_C, name: "Prénom-Très-Long-Composé Nom-De-Famille-Encore-Plus-Long-Pour-Tester-Le-Débordement" };
const YELLOW = "rgb(233, 210, 122)";

// Le serveur de développement compile chaque route à la première visite : délais généreux.
const expect = baseExpect.configure({ timeout: 15_000 });
test.setTimeout(90_000);

const control = (action: string, value = "", query = "") => fetch(`${API}/__auth/${action}${value ? `/${value}` : ""}${query}`, { method: "POST" });
const setGlobalMode = (mode: "ok" | "down" | "slow") => fetch(`${API}/__mode/${mode}`, { method: "POST" });
type LogEntry = { method: string; path: string; scheme: string; keyHeader: boolean; keys?: string[] };
const apiLog = async (): Promise<LogEntry[]> => (await fetch(`${API}/__auth/log`)).json();
const posts = async () => (await apiLog()).filter((entry) => entry.method === "POST" && /\/comments$/.test(entry.path));
const keyedReads = async () => (await apiLog()).filter((entry) => entry.method === "GET" && /\/comments$/.test(entry.path) && entry.scheme === "ApiKey");

test.beforeEach(async ({ context }) => {
  await setGlobalMode("ok");
  await control("reset");
  await context.clearCookies();
});
test.afterAll(async () => {
  await setGlobalMode("ok");
  await control("reset");
});

const account = (page: Page) => page.locator("header").getByRole("group", { name: "Compte" });
const items = (page: Page) => page.getByRole("list", { name: "Commentaires" }).getByRole("listitem");
const rootField = (page: Page) => page.getByLabel("Votre commentaire", { exact: true });
const alerts = (page: Page) => page.locator("main").getByRole("alert");

async function signIn(page: Page, who = A, next = "/topics/25") {
  await page.goto(`/connexion?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Adresse e-mail").fill(who.email);
  await page.getByLabel("Mot de passe").fill(who.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toBeVisible();
  await expect(rootField(page)).toBeVisible();
}

/** La page est interactive quand React a « hydraté » le contenu (sinon les minuteurs n'existent pas encore). */
const hydrated = (page: Page) => page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((key) => key.startsWith("__reactFiber")));

/** Fait avancer l'horloge simulée par petits pas (les réponses du réseau, elles, arrivent en temps réel) jusqu'à `count` relectures. */
async function advanceUntilReads(page: Page, count: number, maxMs = 200_000) {
  await page.waitForTimeout(1_700); // la mémoire de relecture du serveur d'essai dure 1,5 s : on laisse la précédente expirer
  for (let elapsed = 0; elapsed < maxMs; elapsed += 1_000) {
    if ((await keyedReads()).length >= count) return;
    await page.clock.runFor(1_000);
    await page.waitForTimeout(40);
  }
  expect((await keyedReads()).length).toBeGreaterThanOrEqual(count);
}

async function publishRoot(page: Page, text: string) {
  await rootField(page).fill(text);
  await page.getByRole("button", { name: "Publier", exact: true }).click();
}

async function expectNothingOverflows(page: Page) {
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("body *")]
      .filter((element) => !(element instanceof SVGElement) && !element.closest("[hidden]"))
      .filter((element) => element.getBoundingClientRect().right > width + 0.5)
      .map((element) => `${element.tagName}.${element.className}`);
    return { scroll: document.documentElement.scrollWidth - width, offenders };
  });
  expect(overflow.scroll).toBeLessThanOrEqual(0);
  expect(overflow.offenders).toEqual([]);
}

test("L3-01 L4-01 visiteur : une seule invitation à se connecter, aucun formulaire ni « Répondre »", async ({ page }) => {
  await page.goto("/topics/25");
  await expect(items(page)).toHaveCount(6);
  await expect(page.getByText("Connectez-vous pour participer.")).toHaveCount(1);
  await expect(page.locator("main").getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion?next=%2Ftopics%2F25");
  await expect(page.getByRole("button", { name: /répondre|publier/i })).toHaveCount(0);
  await expect(page.locator("textarea")).toHaveCount(0);
});

test("L3-01 L4-02 membre : formulaire « Votre commentaire » avec compteur, et « Répondre à <nom> » sous chaque commentaire", async ({ page }) => {
  await signIn(page);
  await expect(page.getByText("0 / 5000 caractères")).toBeVisible();
  await rootField(page).fill("Bonjour 😀");
  await expect(page.getByText("9 / 5000 caractères")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Répondre à / })).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Répondre à Auteur Synthétique" }).first()).toHaveText("Répondre");
  await expect(page.getByText("Connectez-vous pour participer.")).toHaveCount(0);
});

test("L3-02 L3-03 L3-04 L3-11 publication sans rechargement, signée du membre connecté, jamais avec la clé", async ({ page }) => {
  await signIn(page, A);
  await page.evaluate(() => { (window as unknown as { __marque: string }).__marque = "jamais-recharge"; });
  await publishRoot(page, "Mon premier commentaire de test.");
  const mine = items(page).filter({ hasText: "Mon premier commentaire de test." });
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(A.name);
  await expect(page.getByText("Votre commentaire est publié.")).toHaveAttribute("role", "status");
  await expect(rootField(page)).toHaveValue("");
  await expect(rootField(page)).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { __marque: string }).__marque)).toBe("jamais-recharge");

  // Un autre membre : son propre nom, jamais celui du premier ni celui du titulaire de la clé.
  await account(page).getByRole("button", { name: "Se déconnecter" }).click();
  await signIn(page, B);
  await publishRoot(page, "Commentaire du second membre.");
  await expect(items(page).filter({ hasText: "Commentaire du second membre." })).toContainText(B.name);
  await expect(items(page).filter({ hasText: "Commentaire du second membre." })).not.toContainText(A.name);
  await expect(page.getByText("Titulaire Factice de la Clé")).toHaveCount(0);

  const sent = await posts();
  expect(sent).toHaveLength(2);
  for (const entry of sent) {
    expect(entry.scheme).toBe("Bearer"); // le jeton du membre, jamais « ApiKey »
    expect(entry.keyHeader).toBe(false);
    expect(entry.keys).toEqual(["body"]); // aucun nom d'auteur dans le corps
  }
});

test("L3-05 la clé n'apparaît ni dans la page, ni dans le flux RSC, ni dans les scripts, ni dans les cookies ou le stockage", async ({ page, context }) => {
  const scripts: string[] = [];
  page.on("response", async (response) => {
    if (/\.js(\?|$)/.test(response.url())) scripts.push(await response.text().catch(() => ""));
  });
  await signIn(page, A);
  await publishRoot(page, "Commentaire pour vérifier les fuites.");
  await expect(items(page).filter({ hasText: "Commentaire pour vérifier les fuites." })).toHaveCount(1);
  expect(await page.content()).not.toContain(FAKE_KEY);
  for (const path of ["/topics/25", "/", "/connexion", "/api/topics/25/comments"]) {
    const document = await page.request.get(path);
    const flight = await page.request.get(path, { headers: { RSC: "1" } });
    for (const response of [document, flight]) {
      expect(await response.text(), path).not.toContain(FAKE_KEY);
      expect(JSON.stringify(response.headers()), path).not.toContain(FAKE_KEY);
    }
  }
  for (const script of scripts) expect(script).not.toContain(FAKE_KEY);
  expect(JSON.stringify(await context.cookies())).not.toContain(FAKE_KEY);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))).not.toContain(FAKE_KEY);
});

test("L3-06 texte vide ou trop long : refus clair, texte conservé, aucun appel au service", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(alerts(page)).toContainText("Écrivez votre commentaire");
  await rootField(page).fill("   \n  ");
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(alerts(page)).toContainText("Écrivez votre commentaire");
  const long = "x".repeat(5001);
  await rootField(page).fill(long);
  await expect(page.getByText(/5001 \/ 5000 caractères : trop long/)).toBeVisible();
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(alerts(page)).toContainText("trop long");
  await expect(rootField(page)).toHaveValue(long);
  expect(await posts()).toHaveLength(0);
});

test("L3-07 session expirée à la publication : texte conservé, session supprimée, reconnexion puis retour au texte", async ({ page, context }) => {
  await signIn(page, A);
  await rootField(page).fill("Texte long écrit avant l'expiration.");
  await control("expire-all");
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(alerts(page)).toContainText("Votre session a expiré");
  await expect(rootField(page)).toHaveValue("Texte long écrit avant l'expiration.");
  expect((await context.cookies()).find((cookie) => cookie.name === "estm_session")).toBeUndefined();
  await page.getByRole("link", { name: "Se connecter" }).last().click();
  await expect(page).toHaveURL(/\/connexion\?next=%2Ftopics%2F25$/);
  await page.getByLabel("Adresse e-mail").fill(A.email);
  await page.getByLabel("Mot de passe").fill(A.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/topics\/25$/);
  await expect(rootField(page)).toHaveValue("Texte long écrit avant l'expiration.");
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(items(page).filter({ hasText: "Texte long écrit avant l'expiration." })).toHaveCount(1);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("Texte long"); // brouillon effacé après publication
});

test("L3-08 403, 404, 422, 429 et panne : un message distinct chacun, texte conservé, nouvelle tentative possible", async ({ page }) => {
  await signIn(page);
  const cases: [string, RegExp][] = [
    ["403", /pas le droit de publier/],
    ["404", /sujet n’est plus disponible/],
    ["422", /refusé ce texte/],
    ["429", /Trop de publications/],
    ["503", /ne savons pas si votre commentaire est publié/],
  ];
  const seen = new Set<string>();
  for (const [mode, message] of cases) {
    await control("post-mode", mode);
    await publishRoot(page, `Essai sous le mode ${mode}`);
    await expect(alerts(page)).toContainText(message);
    seen.add((await alerts(page).first().innerText()));
    await expect(rootField(page)).toHaveValue(`Essai sous le mode ${mode}`);
    await expect(page.getByRole("button", { name: "Publier", exact: true })).toBeEnabled();
  }
  expect(seen.size).toBe(cases.length);
  await control("post-mode", "ok");
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(items(page).filter({ hasText: "Essai sous le mode 503" })).toHaveCount(1);
});

test("L3-09 le service enregistre puis coupe : le commentaire est reconnu comme publié, sans second envoi", async ({ page }) => {
  await signIn(page, A);
  await control("post-mode", "save-then-drop");
  await publishRoot(page, "Enregistré mais réponse perdue.");
  await expect(items(page).filter({ hasText: "Enregistré mais réponse perdue." })).toHaveCount(1);
  await expect(page.getByText("Votre commentaire est publié.")).toBeVisible();
  expect(await posts()).toHaveLength(1);
  await page.reload();
  await expect(items(page).filter({ hasText: "Enregistré mais réponse perdue." })).toHaveCount(1);
});

test("L3-10 double clic et Entrée répétée : un seul commentaire créé", async ({ page }) => {
  await signIn(page);
  await control("post-mode", "slow");
  await rootField(page).fill("Envoyé en double ?");
  const button = page.getByRole("button", { name: "Publier", exact: true });
  await button.dblclick();
  await expect(page.getByRole("button", { name: "Publication en cours…" })).toBeDisabled();
  await expect(items(page).filter({ hasText: "Envoyé en double ?" })).toHaveCount(1);
  expect(await posts()).toHaveLength(1);
});

test("L3-12 le texte est affiché tel quel : aucun HTML exécuté", async ({ page }) => {
  await signIn(page);
  const hostile = `<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>`;
  await publishRoot(page, hostile);
  await expect(items(page).filter({ hasText: hostile })).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await expect(page.locator("main img")).toHaveCount(0);
});

test("L4-02 L4-03 réponse : formulaire sous le commentaire visé avec le focus, rattachée au bon parent, en craie jaune", async ({ page }) => {
  await signIn(page, A);
  await page.evaluate(() => { (window as unknown as { __marque: string }).__marque = "jamais-recharge"; });
  const target = items(page).filter({ hasText: "Second commentaire racine" });
  await target.getByRole("button", { name: /^Répondre à / }).click();
  const field = page.getByLabel(/^Votre réponse à /);
  await expect(field).toBeFocused();
  expect(await field.evaluate((element) => element.closest("li")?.textContent?.includes("Second commentaire racine"))).toBe(true);
  await field.fill("Ma réponse au second commentaire.");
  await page.getByRole("button", { name: "Publier la réponse" }).click();

  const reply = items(page).filter({ hasText: "Ma réponse au second commentaire." });
  await expect(reply).toHaveCount(1);
  await expect(reply).toContainText(`${A.name} répond à`);
  await expect(reply).toContainText("Prénom-Très-Long");
  await expect(reply).toBeFocused();
  await expect(page.getByText("Votre réponse est publiée.")).toHaveAttribute("role", "status");
  expect(await reply.evaluate((element) => getComputedStyle(element).color)).toBe(YELLOW);
  expect(await page.evaluate(() => (window as unknown as { __marque: string }).__marque)).toBe("jamais-recharge");
  const [sent] = await posts();
  expect(sent.scheme).toBe("Bearer");
  expect(sent.keys).toEqual(["body", "parent_id"]);
  // Ordre de lecture : le parent, puis sa réponse.
  const texts = await items(page).allInnerTexts();
  const parentIndex = texts.findIndex((text) => text.includes("Second commentaire racine"));
  expect(texts[parentIndex + 1]).toContain("Ma réponse au second commentaire.");
});

test("L4-04 réponse à une réponse profonde : aucun retrait supplémentaire, ordre de lecture conservé", async ({ page }) => {
  await signIn(page, A);
  await items(page).filter({ hasText: "Réponse de niveau 3, sans décalage supplémentaire." }).getByRole("button", { name: /^Répondre à / }).click();
  await page.getByLabel(/^Votre réponse à /).fill("Niveau 4 publié.");
  await page.getByRole("button", { name: "Publier la réponse" }).click();
  await expect(page.getByText("Votre réponse est publiée.")).toBeVisible();
  const deep = items(page).filter({ hasText: "Niveau 4 publié." });
  await expect(deep).toHaveCount(1);
  const lefts = await items(page).evaluateAll((nodes) => nodes.map((node) => ({ text: node.textContent ?? "", left: Math.round(node.getBoundingClientRect().left) })));
  const level1 = lefts.find((row) => row.text.includes("Réponse synthétique de niveau 1."))!.left;
  expect(lefts.find((row) => row.text.includes("Niveau 4 publié."))!.left).toBe(level1);
  const texts = lefts.map((row) => row.text);
  expect(texts.findIndex((text) => text.includes("Niveau 4 publié."))).toBeGreaterThan(texts.findIndex((text) => text.includes("Réponse de niveau 3")));
});

test("L4-05 parent refusé par le service : « n'est plus disponible », texte conservé", async ({ page }) => {
  await signIn(page);
  await items(page).first().getByRole("button", { name: /^Répondre à / }).click();
  await control("post-mode", "422");
  await page.getByLabel(/^Votre réponse à /).fill("Réponse à un parent disparu.");
  await page.getByRole("button", { name: "Publier la réponse" }).click();
  await expect(alerts(page)).toContainText("Le commentaire auquel vous répondez n’est plus disponible");
  await expect(page.getByLabel(/^Votre réponse à /)).toHaveValue("Réponse à un parent disparu.");
});

test("L4-07 Échap et « Annuler » ramènent le focus sur « Répondre » ; un second formulaire ferme le premier sans perdre le texte", async ({ page }) => {
  await signIn(page);
  const first = items(page).nth(0).getByRole("button", { name: /^Répondre à / });
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel(/^Votre réponse à /)).toHaveCount(0);
  await expect(first).toBeFocused();

  await first.click();
  await page.getByLabel(/^Votre réponse à /).fill("Brouillon gardé.");
  await items(page).nth(1).getByRole("button", { name: /^Répondre à / }).click();
  await expect(page.getByLabel(/^Votre réponse à /)).toHaveCount(1);
  await first.click();
  await expect(page.getByLabel(/^Votre réponse à /)).toHaveValue("Brouillon gardé.");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(first).toBeFocused();
  expect(await posts()).toHaveLength(0);
});

test("L4-08 L3-12 à 360 px, noms très longs et mots interminables : rien ne dépasse, cibles de 44 px, formulaire ouvert", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, LONG);
  await publishRoot(page, `Mot interminable : ${"abcdefghij".repeat(40)}`);
  await expect(items(page).filter({ hasText: "abcdefghij" }).last()).toBeVisible();
  await items(page).first().getByRole("button", { name: /^Répondre à / }).click();
  await page.getByLabel(/^Votre réponse à /).fill("Réponse.");
  await expectNothingOverflows(page);
  for (const target of [page.getByRole("button", { name: "Publier la réponse" }), page.getByRole("button", { name: "Annuler" }), page.getByRole("button", { name: "Publier", exact: true }), items(page).first().getByRole("button", { name: /^Répondre à / })]) {
    const box = (await target.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  for (const field of [page.getByLabel(/^Votre réponse à /), rootField(page)]) {
    await field.focus();
    const outline = await field.evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: parseFloat(getComputedStyle(element).outlineWidth), color: getComputedStyle(element).outlineColor }));
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
    expect(outline.color).toBe(YELLOW);
  }
});

test("mise à jour automatique : relecture avec la clé côté serveur, à intervalle modéré, nouveaux commentaires sans rechargement", async ({ page }) => {
  await page.clock.install();
  await page.goto("/topics/25");
  await expect(items(page)).toHaveCount(6);
  await hydrated(page);
  await page.evaluate(() => { (window as unknown as { __marque: string }).__marque = "jamais-recharge"; });
  // Page initiale (lot 1) : lecture publique sans aucun identifiant, et pas encore de relecture avec la clé.
  const initial = (await apiLog()).filter((entry) => /\/topics\/25\/comments$/.test(entry.path));
  expect(initial.map((entry) => entry.scheme)).toEqual(["none"]);
  await control("other-comment", "25", "?body=Arrivé%20pendant%20la%20lecture");
  await page.clock.runFor(5_000);
  expect(await keyedReads()).toHaveLength(0); // pas de rafale : rien avant l'intervalle
  await page.clock.runFor(11_000);
  await expect.poll(async () => (await keyedReads()).length).toBe(1);
  await expect(items(page).filter({ hasText: "Arrivé pendant la lecture" })).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __marque: string }).__marque)).toBe("jamais-recharge");
  await expect(items(page)).toHaveCount(7);
  const reads = await keyedReads();
  expect(reads).toHaveLength(1);
  expect(reads[0].keyHeader).toBe(false);
  await advanceUntilReads(page, 2);
  await page.clock.runFor(5_000);
  expect(await keyedReads()).toHaveLength(2); // une relecture par intervalle, pas de rafale
  await expect(items(page)).toHaveCount(7); // aucun doublon
  expect((await apiLog()).filter((entry) => entry.scheme === "Bearer" && /comments$/.test(entry.path))).toHaveLength(0); // jamais de jeton avec une lecture
});

test("mise à jour automatique : visiteur aussi, et la route du site ne renvoie que des champs publics", async ({ page }) => {
  await page.goto("/topics/25");
  const response = await page.request.get("/api/topics/25/comments");
  expect(response.headers()["cache-control"]).toBe("no-store");
  const text = await response.text();
  const data = JSON.parse(text) as { status: string; comments: Record<string, unknown>[] };
  expect(data.status).toBe("ok");
  expect(data.comments.length).toBe(6);
  for (const comment of data.comments) expect(Object.keys(comment).sort()).toEqual(["author", "body", "id", "parentId", "publishedAt", "topicId"]);
  expect(text).not.toContain("identifiant-technique-secret");
  expect(text).not.toContain(FAKE_KEY);
  expect((await page.request.get("/api/topics/abc/comments")).status()).toBe(404);
});

test("mise à jour automatique : clé refusée, la relecture continue en lecture publique (sans aucun en-tête), sans message d'erreur", async ({ page }) => {
  await control("key-mode", "401");
  await page.clock.install();
  await page.goto("/topics/25");
  await expect(items(page)).toHaveCount(6);
  await hydrated(page);
  await control("other-comment", "25", "?body=Vu%20malgr%C3%A9%20la%20cl%C3%A9%20refus%C3%A9e");
  await advanceUntilReads(page, 1);
  await expect(items(page).filter({ hasText: "Vu malgré la clé refusée" })).toHaveCount(1); // la relecture publique a réussi
  const feed = async () => (await apiLog()).filter((entry) => entry.method === "GET" && /\/topics\/25\/comments$/.test(entry.path)).map((entry) => entry.scheme);
  expect(await feed()).toEqual(["none", "ApiKey", "none"]); // lecture de la page, clé refusée, puis repli sans en-tête
  for (const entry of (await apiLog()).filter((item) => item.scheme === "none")) expect(entry.keyHeader).toBe(false);
  await expect(page.getByText(/mise à jour automatique/)).toHaveCount(0);
  await control("other-comment", "25", "?body=Deuxi%C3%A8me%20arriv%C3%A9e");
  await advanceUntilReads(page, 2); // le rythme continue : aucun arrêt
  await expect(items(page).filter({ hasText: "Deuxième arrivée" })).toHaveCount(1);
  expect(await feed()).toEqual(["none", "ApiKey", "none", "ApiKey", "none"]);
  await expect(page.getByText(/mise à jour automatique/)).toHaveCount(0);
});

test("relecture : un même texte déjà publié n'est jamais pris pour le résultat d'un envoi échoué (texte conservé, erreur affichée)", async ({ page }) => {
  await signIn(page, A);
  await publishRoot(page, "Merci beaucoup !");
  await expect(items(page).filter({ hasText: "Merci beaucoup !" })).toHaveCount(1);
  await expect(rootField(page)).toHaveValue("");
  await control("post-mode", "503");
  await publishRoot(page, "Merci beaucoup !");
  await expect(alerts(page)).toContainText("Nous ne savons pas si votre commentaire est publié");
  await expect(rootField(page)).toHaveValue("Merci beaucoup !");
  await expect(items(page).filter({ hasText: "Merci beaucoup !" })).toHaveCount(1); // jamais de succès silencieux
  expect(await posts()).toHaveLength(2);
});

test("message « publié » : annoncé puis disparu au bout de quelques secondes, sans recharger", async ({ page }) => {
  await signIn(page, A);
  await publishRoot(page, "Message éphémère.");
  const message = page.getByText("Votre commentaire est publié.");
  await expect(message).toBeVisible();
  await expect(message).toHaveAttribute("role", "status");
  await expect(message).toBeHidden({ timeout: 12_000 });
  await expect(items(page).filter({ hasText: "Message éphémère." })).toHaveCount(1);
});

test("route de relecture : mémoire courte commune, un numéro invalide ne touche pas le service, aucun en-tête de clé dans la réponse", async ({ page }) => {
  await page.goto("/topics/25");
  await page.waitForTimeout(1_700); // laisse expirer toute lecture mémorisée par un test précédent
  const reads = async () => (await apiLog()).filter((entry) => entry.method === "GET" && /\/comments$/.test(entry.path)).length;
  const before = await reads();
  const [first, second] = [await page.request.get("/api/topics/25/comments"), await page.request.get("/api/topics/25/comments")];
  expect(first.status()).toBe(200);
  expect(await second.json()).toEqual(await first.json());
  expect((await reads()) - before).toBe(1); // deux demandes rapprochées : une seule requête sortante
  expect(first.headers()["cache-control"]).toBe("no-store"); // jamais mis en cache par le navigateur
  expect(JSON.stringify(first.headers())).not.toContain(FAKE_KEY);
  await page.waitForTimeout(1_700);
  await page.request.get("/api/topics/25/comments");
  expect((await reads()) - before).toBe(2); // la mémoire a expiré
  for (const id of ["abc", "0", "-1", "1.5"]) expect((await page.request.get(`/api/topics/${id}/comments`)).status()).toBe(404);
  expect((await reads()) - before).toBe(2); // aucun appel sortant pour un numéro invalide
});

test("mise à jour automatique : 429 du site, on patiente le temps demandé, sans message alarmant", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/topics/25/comments", async (route) => {
    requests += 1;
    await route.fulfill({ status: 429, headers: { "Retry-After": "40", "Cache-Control": "no-store" }, contentType: "application/json", body: JSON.stringify({ status: "rate-limited" }) });
  });
  await page.clock.install();
  await page.goto("/topics/25");
  await expect(items(page)).toHaveCount(6);
  await hydrated(page);
  for (let elapsed = 0; elapsed < 60_000 && requests < 1; elapsed += 1_000) { // (la minuterie de la page peut naître après l'hydratation)
    await page.clock.runFor(1_000);
    await page.waitForTimeout(40);
  }
  await expect.poll(() => requests).toBe(1);
  await page.waitForTimeout(300);
  await page.clock.runFor(38_000);
  expect(requests).toBe(1); // pas avant les 40 s demandées
  await page.clock.runFor(3_000);
  await expect.poll(() => requests).toBe(2);
  await expect(page.getByText(/interrompue|indisponible|erreur/i)).toHaveCount(0);
});

test("mise à jour automatique : service coupé, recul progressif puis message d'interruption, reprise au retour du service", async ({ page }) => {
  await page.clock.install();
  await page.goto("/topics/25");
  await expect(items(page)).toHaveCount(6);
  await hydrated(page);
  await setGlobalMode("down");
  await advanceUntilReads(page, 1); // échec 1, prochain essai dans 30 s
  await page.waitForTimeout(300);
  await page.clock.runFor(20_000);
  expect(await keyedReads()).toHaveLength(1); // pas de tentative trop tôt
  await advanceUntilReads(page, 2, 40_000); // échec 2, prochain essai dans 60 s
  await page.waitForTimeout(300);
  await advanceUntilReads(page, 3, 90_000); // échec 3
  await expect(page.getByText(/momentanément interrompue/)).toHaveAttribute("role", "status");
  await setGlobalMode("ok");
  await control("other-comment", "25", "?body=Après%20la%20panne");
  await advanceUntilReads(page, 4, 200_000);
  await expect(items(page).filter({ hasText: "Après la panne" })).toHaveCount(1);
  await expect(page.getByText(/momentanément interrompue/)).toHaveCount(0);
});

test("publication et relecture ensemble : le commentaire publié n'est pas dupliqué par la relecture", async ({ page }) => {
  await page.clock.install();
  await signIn(page, A);
  await publishRoot(page, "Publié puis relu.");
  await expect(items(page).filter({ hasText: "Publié puis relu." })).toHaveCount(1);
  await page.clock.runFor(16_000);
  await expect.poll(async () => (await keyedReads()).length).toBeGreaterThan(0);
  await expect(items(page).filter({ hasText: "Publié puis relu." })).toHaveCount(1);
  for (const entry of await apiLog()) {
    // Un seul en-tête d'authentification par requête : jamais le jeton et la clé ensemble.
    expect(["none", "Bearer", "ApiKey"]).toContain(entry.scheme);
    expect(entry.keyHeader).toBe(false);
    if (entry.scheme === "ApiKey") expect(entry.method).toBe("GET");
    if (entry.scheme === "Bearer") expect(entry.method === "POST" || entry.path.startsWith("/api/v1/auth/")).toBe(true);
  }
  expect(SITE).toContain("127.0.0.1");
});
