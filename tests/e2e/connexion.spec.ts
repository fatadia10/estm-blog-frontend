import { expect as baseExpect, test, type BrowserContext, type Page } from "@playwright/test";
import { PWD_A, PWD_B, PWD_BAD, PWD_C, PWD_X } from "../support/fake-credentials.mjs";

// Le serveur de développement compile chaque route à la première visite : délais généreux après une connexion.
const expect = baseExpect.configure({ timeout: 15_000 });
test.setTimeout(90_000);

// Lot 2 : connexion, compte, déconnexion. Fausse API locale uniquement, comptes et jetons SYNTHÉTIQUES.
const API = "http://127.0.0.1:3101";
const SITE = "http://127.0.0.1:3100";
const A = { email: "membre.a@exemple.invalid", password: PWD_A, name: "Membre Synthétique A" };
const B = { email: "membre.b@exemple.invalid", password: PWD_B, name: "Membre Synthétique B" };
const LONG = { email: "membre.long@exemple.invalid", password: PWD_C, name: "Prénom-Très-Long-Composé Nom-De-Famille-Encore-Plus-Long-Pour-Tester-Le-Débordement" };
const YELLOW = "rgb(233, 210, 122)";

const control = (action: string, value = "") => fetch(`${API}/__auth/${action}${value ? `/${value}` : ""}`, { method: "POST" });
const setGlobalMode = (mode: "ok" | "down" | "slow") => fetch(`${API}/__mode/${mode}`, { method: "POST" });
const apiLog = async (): Promise<{ method: string; path: string; scheme: string }[]> => (await fetch(`${API}/__auth/log`)).json();
const lastToken = async (): Promise<string> => ((await (await fetch(`${API}/__auth/last-token`)).json()) as { token: string }).token;

test.beforeEach(async ({ context }) => {
  await setGlobalMode("ok");
  await control("reset");
  await context.clearCookies();
});
test.afterAll(async () => {
  await setGlobalMode("ok");
  await control("reset");
});

// Le conteneur d'annonce de route de Next.js est aussi un role="alert" : on ne regarde que le contenu de la page.
const alerts = (page: Page) => page.locator("main").getByRole("alert");
const account = (page: Page) => page.locator("header").getByRole("group", { name: "Compte" });

async function fillAndSubmit(page: Page, who: { email: string; password: string }) {
  await page.getByLabel("Adresse e-mail").fill(who.email);
  await page.getByLabel("Mot de passe").fill(who.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

async function signIn(page: Page, who = A, next?: string) {
  await page.goto(next ? `/connexion?next=${encodeURIComponent(next)}` : "/connexion");
  await fillAndSubmit(page, who);
  await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toBeVisible();
}

const sessionCookie = async (context: BrowserContext) => (await context.cookies()).find((cookie) => cookie.name === "estm_session");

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

test("L2-01 visiteur : « Se connecter » dans l'en-tête, aucune action d'écriture", async ({ page }) => {
  for (const path of ["/", "/topics/25", "/topics/999999"]) {
    await page.goto(path);
    await expect(account(page).getByRole("link", { name: "Se connecter" })).toBeVisible();
    await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /répondre|publier/i })).toHaveCount(0);
    await expect(page.locator("textarea")).toHaveCount(0);
  }
  expect(await apiLog()).toEqual(expect.not.arrayContaining([expect.objectContaining({ path: "/api/v1/auth/me" })])); // sans cookie, aucun appel de profil
});

test("L2-02 connexion depuis un sujet : retour au sujet, nom affiché, session conservée", async ({ page }) => {
  await page.goto("/topics/25");
  await account(page).getByRole("link", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/connexion\?next=%2Ftopics%2F25$/);
  await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
  await expect(account(page).getByRole("link", { name: "Se connecter" })).toHaveCount(0);
  await fillAndSubmit(page, A);

  await expect(page).toHaveURL(/\/topics\/25$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sujet synthétique 25" })).toBeVisible();
  await expect(account(page)).toContainText(A.name);
  await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toBeVisible();

  await page.getByRole("link", { name: "ESTM, retour à l’accueil" }).click(); // navigation sans rechargement complet
  await expect(page).toHaveURL(/\/$/);
  await expect(account(page)).toContainText(A.name);
  await page.reload();
  await expect(account(page)).toContainText(A.name);
  await page.goto("/connexion");
  await expect(page.getByText(`Vous êtes déjà connecté en tant que ${A.name}`)).toBeVisible();
  await expect(page.getByLabel("Mot de passe")).toHaveCount(0);
});

test("L2-02 sans page demandée, la connexion mène à l'accueil", async ({ page }) => {
  await signIn(page, B);
  await expect(page).toHaveURL(`${SITE}/`);
  await expect(account(page)).toContainText(B.name);
});

test("L2-03 une cible de retour hostile ramène à l'accueil, jamais ailleurs", async ({ page, context }) => {
  for (const next of ["//autre.test", "https://autre.test/x", "/\\autre.test", "javascript:alert(1)", "/connexion"]) {
    await context.clearCookies();
    await page.goto(`/connexion?next=${encodeURIComponent(next)}`);
    await fillAndSubmit(page, A);
    await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toBeVisible();
    expect(page.url(), next).toBe(`${SITE}/`);
  }
});

test("L2-03 membre déjà connecté : le lien « Continuer » ne devient jamais externe, même avec une cible normalisée en //", async ({ page }) => {
  await signIn(page, A);
  const hostile = ["/.//autre.test/x", "/a/..//autre.test", "/..//autre.test", "/%2e//autre.test", "/x/%2e%2e//autre.test", "/%2f/autre.test", "/%5cautre.test", "//autre.test", "https://autre.test"];
  for (const next of hostile) {
    await page.goto(`/connexion?next=${encodeURIComponent(next)}`);
    const href = await page.getByRole("link", { name: "Continuer" }).getAttribute("href");
    expect(href, next).toBe("/");
  }
});

test("L2-04 mauvais identifiants : message unique, mot de passe vidé, adresse conservée, erreur annoncée", async ({ page, context }) => {
  await page.goto("/connexion");
  await fillAndSubmit(page, { email: A.email, password: PWD_BAD });
  const alert = alerts(page);
  await expect(alert).toHaveText("Erreur : Adresse ou mot de passe incorrect.");
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue(A.email);
  await expect(page.getByLabel("Mot de passe")).toHaveValue("");
  await expect(page.getByLabel("Mot de passe")).toBeFocused();
  await expect(page.getByLabel("Mot de passe")).toHaveAttribute("aria-describedby", /connexion-erreur/);
  expect(await sessionCookie(context)).toBeUndefined();
  expect(await page.content()).not.toContain("mauvais-mot-de-passe-factice");

  // Une adresse inconnue donne exactement le même message : on ne révèle pas quels comptes existent.
  await fillAndSubmit(page, { email: "inconnu@exemple.invalid", password: PWD_X });
  await expect(alert).toHaveText("Erreur : Adresse ou mot de passe incorrect.");
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue("inconnu@exemple.invalid");
});

test("L2-05 champs vides ou adresse invalide : erreur au champ, aucun appel au service", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Mot de passe")).toHaveAttribute("aria-invalid", "true");
  await expect(alerts(page)).toHaveCount(2);
  await expect(page.getByLabel("Adresse e-mail")).toBeFocused();

  await page.getByLabel("Adresse e-mail").fill("pas-une-adresse");
  await page.getByLabel("Mot de passe").fill("x");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.locator("#connexion-email-erreur")).toContainText("forme attendue");
  await expect(page.locator("#connexion-mot-de-passe-erreur")).toHaveCount(0);
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue("pas-une-adresse");
  expect((await apiLog()).filter((entry) => entry.path === "/api/v1/auth/login")).toHaveLength(0);

  await control("login-mode", "422"); // le service refuse malgré une saisie plausible
  await fillAndSubmit(page, { email: A.email, password: A.password });
  await expect(alerts(page)).toHaveCount(1);
  await expect(alerts(page)).toContainText("pas accepté");
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue(A.email);
});

test("L2-06 limite de débit, panne ou réponse inutilisable : message clair, saisie conservée, aucune session", async ({ page, context }) => {
  const cases: [() => Promise<unknown>, RegExp][] = [
    [() => control("login-mode", "429"), /trop de tentatives/i],
    [() => control("login-mode", "503"), /momentanément indisponible/i],
    [() => control("login-mode", "invalid-body"), /momentanément indisponible/i],
    [() => setGlobalMode("down"), /momentanément indisponible/i],
  ];
  for (const [arrange, message] of cases) {
    await control("reset");
    await setGlobalMode("ok");
    await arrange();
    await page.goto("/connexion");
    await fillAndSubmit(page, A);
    await expect(alerts(page)).toContainText(message);
    await expect(page.getByLabel("Adresse e-mail")).toHaveValue(A.email);
    await expect(page.getByLabel("Mot de passe")).toHaveValue("");
    expect(await sessionCookie(context)).toBeUndefined();
    await expect(page.locator("header").getByRole("button", { name: "Se déconnecter" })).toHaveCount(0);
  }
});

test("L2-07 le jeton reste côté serveur : cookie HttpOnly, absent du HTML, du flux RSC, des URL et du stockage", async ({ page, context }) => {
  const seen: string[] = [];
  page.on("request", (request) => seen.push(request.url()));
  await signIn(page, A, "/topics/25");
  const token = await lastToken();
  expect(token).toMatch(/^jeton-factice-/);

  const cookie = await sessionCookie(context);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/", value: token });
  expect(cookie!.secure).toBe(false); // HTTP local ; Secure en HTTPS ou en production (test unitaire)
  expect(cookie!.expires).toBeGreaterThan(Date.now() / 1000);
  expect(cookie!.expires).toBeLessThanOrEqual(Date.now() / 1000 + 3600);

  expect(await page.evaluate(() => document.cookie)).not.toContain("estm_session");
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain(token);
  const html = await page.content();
  const forbidden = [token, A.email, A.password, "estm_session", "identifiant-technique"];
  for (const value of forbidden) expect(html).not.toContain(value);

  for (const path of ["/topics/25", "/", "/connexion"]) {
    const document = await page.request.get(path);
    const flight = await page.request.get(path, { headers: { RSC: "1" } });
    for (const body of [await document.text(), await flight.text()]) for (const value of forbidden) expect(body, `${path} ${value}`).not.toContain(value);
  }
  for (const url of seen) {
    expect(url).not.toContain(token);
    expect(new URL(url).origin, url).toBe(SITE); // le navigateur ne parle jamais au service d'API
  }
  await page.evaluate(() => Promise.resolve());
});

test("L2-08 déconnexion : cookie effacé, service informé, retour à « Se connecter »", async ({ page, context }) => {
  await signIn(page, A, "/topics/25");
  await account(page).getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/connexion\?statut=deconnecte$/);
  await expect(page.getByText("Vous êtes déconnecté.")).toBeVisible();
  expect(await sessionCookie(context)).toBeUndefined();
  expect((await apiLog()).filter((entry) => entry.path === "/api/v1/auth/logout")).toEqual([{ method: "POST", path: "/api/v1/auth/logout", scheme: "Bearer", keyHeader: false }]);
  await page.goto("/topics/25");
  await expect(account(page).getByRole("link", { name: "Se connecter" })).toBeVisible();
  await expect(page.getByText(A.name)).toHaveCount(0);
});

test("L2-08 déconnexion malgré un 401 ou un service coupé, avec un message honnête", async ({ page, context }) => {
  for (const [mode, message] of [["401", /session avait déjà expiré/], ["503", /n’a pas confirmé la fermeture/]] as const) {
    await control("reset");
    await signIn(page, A);
    await control("logout-mode", mode);
    await account(page).getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByText(message)).toBeVisible();
    expect(await sessionCookie(context)).toBeUndefined();
    await page.goto("/");
    await expect(account(page).getByRole("link", { name: "Se connecter" })).toBeVisible();
  }
});

test("L2-09 session expirée : la page se comporte comme pour un visiteur, sans erreur technique", async ({ page }) => {
  await signIn(page, A, "/topics/25");
  await control("expire-all");
  await page.reload();
  await expect(account(page).getByRole("link", { name: "Se connecter" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Sujet synthétique 25" })).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  await expect(page.getByText(A.name)).toHaveCount(0);
  await account(page).getByRole("link", { name: "Se connecter" }).click(); // une nouvelle connexion est nécessaire et possible
  await fillAndSubmit(page, A);
  await expect(page).toHaveURL(/\/topics\/25$/);
  await expect(account(page)).toContainText(A.name);
});

test("profil momentanément indisponible : on le dit, sans inventer de nom ni de visiteur", async ({ page }) => {
  await signIn(page, A);
  await control("me-mode", "503");
  await page.reload();
  await expect(account(page)).toContainText("Compte momentanément indisponible.");
  await expect(account(page).getByRole("link", { name: "Se connecter" })).toHaveCount(0);
  await expect(page.getByText(A.name)).toHaveCount(0);
  await expect(page.getByRole("article").first()).toBeVisible(); // la lecture publique continue
});

test("L2-10 L2-11 pas de fuite entre visiteurs : cache privé, lectures publiques sans identifiant", async ({ page, browser }) => {
  await signIn(page, A, "/topics/25");
  const token = await lastToken();
  const withSession = await page.request.get("/topics/25");
  expect(withSession.headers()["cache-control"] ?? "").toMatch(/no-store|private/);

  const visitor = await browser.newContext({ baseURL: SITE });
  for (const path of ["/", "/topics/25", "/connexion"]) {
    const response = await visitor.request.get(path);
    const body = await response.text();
    expect(body, path).not.toContain(A.name);
    expect(body, path).not.toContain(token);
    expect(response.headers()["cache-control"] ?? "", path).not.toMatch(/s-maxage=[1-9]|public/);
  }
  await visitor.close();

  const log = await apiLog();
  const reads = log.filter((entry) => entry.method === "GET" && /^\/api\/v1\/(topics|categories)/.test(entry.path));
  expect(reads.length).toBeGreaterThan(0);
  for (const read of reads) expect(read.scheme, read.path).toBe("none");
  for (const entry of log) expect(["none", "Bearer"], entry.path).toContain(entry.scheme); // jamais ApiKey ni x-api-key
  expect(log.filter((entry) => entry.scheme === "Bearer").every((entry) => entry.path.startsWith("/api/v1/auth/"))).toBe(true);
});

test("L2-10 deux membres successifs : chacun voit son nom, jamais celui de l'autre", async ({ page, context }) => {
  await signIn(page, A);
  await account(page).getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/statut=deconnecte/);
  await signIn(page, B, "/topics/25");
  await expect(account(page)).toContainText(B.name);
  await expect(page.getByText(A.name)).toHaveCount(0);
  expect(await sessionCookie(context)).toBeDefined();
});

test("protection intersite : une déconnexion déclenchée depuis une autre origine est refusée", async ({ page, context }) => {
  await signIn(page, A);
  await page.goto("/");
  const actionField = await page.locator('header form input[name^="$ACTION_ID_"]').getAttribute("name");
  expect(actionField).toBeTruthy();
  const before = (await apiLog()).filter((entry) => entry.path === "/api/v1/auth/logout").length;
  const forged = await page.request.post("/", {
    headers: { Origin: "https://autre.test" },
    multipart: { [actionField!]: "" },
    maxRedirects: 0,
    failOnStatusCode: false,
  });
  expect(forged.headers()["set-cookie"] ?? "").not.toContain("estm_session");
  expect((await apiLog()).filter((entry) => entry.path === "/api/v1/auth/logout")).toHaveLength(before);
  expect(await sessionCookie(context)).toBeDefined();
  await page.reload();
  await expect(account(page)).toContainText(A.name);

  // Témoin : la même requête, avec l'origine du site, déconnecte bien (le test ci-dessus ne passe donc pas à vide).
  await page.request.post("/", { headers: { Origin: SITE }, multipart: { [actionField!]: "" }, maxRedirects: 0, failOnStatusCode: false });
  expect((await apiLog()).filter((entry) => entry.path === "/api/v1/auth/logout")).toHaveLength(before + 1);
  expect(await sessionCookie(context)).toBeUndefined();
});

test("L2-12 formulaire au clavier : libellés, autocomplete, focus jaune visible, cibles de 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/connexion");
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute("autocomplete", "email");
  await expect(page.getByLabel("Mot de passe")).toHaveAttribute("autocomplete", "current-password");
  await expect(page.getByLabel("Mot de passe")).toHaveAttribute("type", "password");

  await page.keyboard.press("Tab"); // lien d'évitement
  await page.keyboard.press("Tab"); // « ESTM »
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Adresse e-mail")).toBeFocused();
  await page.keyboard.type(A.email);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Mot de passe")).toBeFocused();
  await page.keyboard.type(A.password);
  for (const locator of [page.getByLabel("Adresse e-mail"), page.getByLabel("Mot de passe")]) {
    await locator.focus();
    const outline = await locator.evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, width: parseFloat(getComputedStyle(element).outlineWidth), color: getComputedStyle(element).outlineColor }));
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThanOrEqual(2);
    expect(outline.color).toBe(YELLOW);
  }
  for (const target of [page.getByLabel("Adresse e-mail"), page.getByLabel("Mot de passe"), page.getByRole("button", { name: "Se connecter" }), page.getByRole("link", { name: "Retour aux sujets" })]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expectNothingOverflows(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(account(page).getByRole("button", { name: "Se déconnecter" })).toBeVisible();
});

test("L2-12 à 360 px, un nom très long ne dépasse pas ; « Se déconnecter » reste une cible de 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, LONG);
  for (const path of ["/", "/topics/25", "/connexion", "/topics/999999"]) {
    await page.goto(path);
    await expect(account(page)).toContainText(LONG.name);
    await expectNothingOverflows(page);
    const box = await account(page).getByRole("button", { name: "Se déconnecter" }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  await page.goto("/connexion");
  await page.setViewportSize({ width: 360, height: 740 });
  await expectNothingOverflows(page);
});

test("l'en-tête garde son ordre de lecture : lien d'évitement, ESTM, compte, puis le contenu", async ({ page }) => {
  await signIn(page, A, "/topics/25");
  const order = await page.evaluate(() => [...document.querySelectorAll("a, button")].filter((element) => !element.closest("[hidden]")).map((element) => element.getAttribute("aria-label") ?? element.textContent?.trim()));
  expect(order.slice(0, 4)).toEqual(["Aller au contenu", "ESTM, retour à l’accueil", "Se déconnecter", "← Retour aux sujets"]);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/ESTM\s*Blog officiel$/);
});

test("identité du tableau sur la page de connexion : palette, polices, aucune boîte, états alignés", async ({ page }) => {
  await page.goto("/connexion");
  await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
  const styles = await page.evaluate(() => {
    const h1 = getComputedStyle(document.querySelector("h1")!);
    const input = getComputedStyle(document.querySelector("input[name=email]")!);
    const button = getComputedStyle(document.querySelector("form button")!);
    return { h1: h1.fontFamily, input: input.fontFamily, button: button.fontFamily, background: getComputedStyle(document.body).backgroundColor, inputBackground: input.backgroundColor, inputBorder: [input.borderTopWidth, input.borderLeftWidth, input.borderRightWidth], shadow: input.boxShadow };
  });
  expect(styles.h1).toMatch(/Caveat/i);
  expect(styles.button).toMatch(/Caveat/i);
  expect(styles.input).toMatch(/DM Sans/i);
  expect(styles.background).toBe("rgb(24, 52, 43)");
  expect(styles.inputBackground).toBe("rgba(0, 0, 0, 0)");
  expect(styles.inputBorder).toEqual(["0px", "0px", "0px"]);
  expect(styles.shadow).toBe("none");
});
