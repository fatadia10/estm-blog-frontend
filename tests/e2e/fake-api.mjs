// Fausse API locale pour les tests E2E : données entièrement synthétiques.
// Lecture publique (GET) et authentification synthétique (connexion, profil, déconnexion).
// Le mode global (ok, down, slow) se change par POST /__mode/<mode> ; l'authentification se pilote par /__auth/* (pilotage du test, pas du site).
// Comptes, courriels, mots de passe et jetons sont INVENTÉS (domaine réservé .invalid) : aucune donnée réelle, aucun appel au vrai service.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { FAKE_KEY } from "../support/fake-credentials.mjs";

const port = Number(process.env.FAKE_API_PORT ?? 3101);
const CATEGORY_NAMES = [
  ["actualites", "Actualités ESTM", "#1D4ED8"],
  ["vie", "Vie étudiante", "#BE123C"],
  ["tech", "Technologie", "#0F766E"],
  ["management", "Management & entrepreneuriat", "#7C3AED"],
  ["projets", "Projets étudiants", "#B45309"],
  ["carrieres", "Carrières & stages", "#0369A1"],
  ["evenements", "Événements", "#C2410C"],
  ["ressources", "Ressources & conseils", "#4D7C0F"],
];
const categories = CATEGORY_NAMES.map(([code, name, color_hex], index) => ({ id: index + 1, code, name, color_hex, sort_order: index }));
const author = { id: 1, username: "identifiant-technique-secret", display_name: "Auteur Synthétique" };

const topics = Array.from({ length: 25 }, (_, index) => {
  const id = 25 - index;
  return {
    id,
    title: `Sujet synthétique ${id}`,
    body: id === 25 ? `Premier paragraphe du sujet complet.\n\n${"Un long texte de démonstration. ".repeat(20)}Fin du texte complet.` : `Texte du sujet ${id}.`,
    category: categories[id % categories.length],
    author,
    created_at: new Date(Date.UTC(2026, 11, 1, 0, id)).toISOString(),
    updated_at: new Date(Date.UTC(2026, 11, 1, 0, id)).toISOString(),
  };
});
const member = (id, display_name) => ({ id, username: `identifiant-technique-secret-${id}`, display_name });
const memberB = member(2, "Autre Membre");
const memberC = member(3, "Troisième Membre");
const memberLong = member(4, "Prénom-Très-Long-Composé Nom-De-Famille-Encore-Plus-Long-Pour-Tester-Le-Débordement");
const comment = (topic_id, id, parent_id, body, who, created_at) => ({ id, topic_id, parent_id, body, author: who, created_at });
const comments = {
  // Sujet 25 : plusieurs niveaux de réponses (jusqu'à 4), deux racines, ordre d'envoi volontairement mélangé.
  25: [
    comment(25, 1, null, "Premier commentaire synthétique.", author, "2026-12-02T10:00:00Z"),
    comment(25, 6, null, `Second commentaire racine, avec un mot interminable : ${"abcdefghij".repeat(12)}`, memberLong, "2026-12-03T09:00:00Z"),
    comment(25, 5, 1, "Seconde réponse au premier commentaire.", memberC, "2026-12-02T14:00:00Z"),
    comment(25, 2, 1, "Réponse synthétique de niveau 1.", memberB, "2026-12-02T11:00:00Z"),
    comment(25, 4, 3, "Réponse de niveau 3, sans décalage supplémentaire.", memberB, "2026-12-02T13:00:00Z"),
    comment(25, 3, 2, "Réponse de niveau 2, au même décalage que le niveau 1.", author, "2026-12-02T12:00:00Z"),
  ],
  // Sujet 23 : parent_id orphelin, auto-référence, valeur invalide, parent d'un autre sujet, cycle. Tout s'affiche à plat.
  23: [
    comment(23, 10, null, "Racine de contrôle.", author, "2026-12-04T10:00:00Z"),
    comment(23, 11, 9999, "Orphelin : parent inconnu.", memberB, "2026-12-04T11:00:00Z"),
    comment(23, 12, 12, "Auto-référence.", memberC, "2026-12-04T12:00:00Z"),
    comment(23, 13, "abc", "Parent invalide.", author, "2026-12-04T13:00:00Z"),
    comment(23, 14, 1, "Parent appartenant à un autre sujet.", memberB, "2026-12-04T14:00:00Z"),
    comment(23, 15, 16, "Cycle, première moitié.", memberC, "2026-12-04T15:00:00Z"),
    comment(23, 16, 15, "Cycle, seconde moitié.", author, "2026-12-04T16:00:00Z"),
  ],
};

// Comptes synthétiques. Le courriel figure dans /auth/me (comme le vrai contrat) pour vérifier qu'il ne fuit jamais vers le navigateur.
const account = (id, email, password, display_name) => ({ email, password, profile: { id, email, display_name, role: "member" } });
const accounts = [
  account(101, "membre.a@exemple.invalid", "mot-de-passe-factice-a", "Membre Synthétique A"),
  account(102, "membre.b@exemple.invalid", "mot-de-passe-factice-b", "Membre Synthétique B"),
  account(103, "membre.long@exemple.invalid", "mot-de-passe-factice-c", "Prénom-Très-Long-Composé Nom-De-Famille-Encore-Plus-Long-Pour-Tester-Le-Débordement"),
];
const tokens = new Map(); // jeton factice -> { email, expiresAt, revoked }
const requestLog = []; // méthode, chemin, schéma d'authentification : jamais de jeton, de mot de passe ni de corps
let lastToken = null;
let loginMode = "ok"; // ok | 401 | 422 | 429 | 503 | invalid-body
let logoutMode = "ok"; // ok | 401 | 503
let meMode = "ok"; // ok | 503
let expiresIn = 3600;

const authScheme = (request) => {
  const header = request.headers.authorization;
  if (request.headers["x-api-key"]) return "x-api-key";
  if (!header) return "none";
  return header.split(" ")[0] === "Bearer" ? "Bearer" : header.split(" ")[0] === "ApiKey" ? "ApiKey" : "other";
};
const bearerToken = (request) => {
  const match = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "");
  return match ? match[1] : undefined;
};
const readJson = (request) =>
  new Promise((resolve) => {
    let raw = "";
    request.on("data", (chunk) => { raw += chunk; if (raw.length > 10_000) request.destroy(); });
    request.on("end", () => { try { resolve(JSON.parse(raw)); } catch { resolve(undefined); } });
    request.on("error", () => resolve(undefined));
  });
const failure = (response, status, code, message) => send(response, status, { error: { code, message, details: null } });

// Clé d'API FACTICE : la vraie clé n'existe nulle part dans ce dépôt. Le site la reçoit par l'environnement du test.
const FEED_KEY = FAKE_KEY;
const keyOwner = { id: 900, username: "identifiant-technique-secret-cle", display_name: "Titulaire Factice de la Clé" };
const initialComments = structuredClone(comments);
let nextCommentId = 1000;
let keyMode = "ok"; // ok | 401 | 403 | 503 : réponse aux lectures faites avec la clé
let postMode = "ok"; // ok | 401 | 403 | 404 | 422 | 429 | 503 | slow | save-then-drop

let mode = "ok";
const send = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
  const control = url.pathname.match(/^\/__mode\/(ok|down|slow)$/);
  if (control && request.method === "POST") {
    mode = control[1];
    return send(response, 200, { mode });
  }
  // Pilotage de l'authentification synthétique (tests seulement).
  if (url.pathname.startsWith("/__auth/")) {
    const [, , action, value] = url.pathname.split("/");
    if (request.method === "GET" && action === "log") return send(response, 200, requestLog);
    if (request.method === "GET" && action === "last-token") return send(response, 200, { token: lastToken });
    if (request.method !== "POST") return send(response, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "POST attendu." } });
    if (action === "login-mode") loginMode = value;
    else if (action === "logout-mode") logoutMode = value;
    else if (action === "me-mode") meMode = value;
    else if (action === "expires-in") expiresIn = Number(value);
    else if (action === "expire-all") for (const record of tokens.values()) record.expiresAt = 0;
    else if (action === "key-mode") keyMode = value;
    else if (action === "post-mode") postMode = value;
    else if (action === "other-comment") {
      // Simule le commentaire d'un autre membre (Autre Membre), publié hors du site.
      const topicId = Number(value);
      const created = comment(topicId, nextCommentId++, url.searchParams.get("parent") ? Number(url.searchParams.get("parent")) : null, url.searchParams.get("body") ?? "Commentaire d'un autre membre.", memberB, new Date().toISOString());
      (comments[topicId] ??= []).push(created);
      return send(response, 200, { id: created.id });
    }
    else if (action === "reset") {
      tokens.clear(); requestLog.length = 0; lastToken = null; loginMode = logoutMode = meMode = "ok"; expiresIn = 3600; keyMode = postMode = "ok";
      for (const key of Object.keys(comments)) delete comments[key];
      Object.assign(comments, structuredClone(initialComments));
      nextCommentId = 1000;
    }
    else return send(response, 404, { error: { code: "NOT_FOUND", message: "Commande inconnue." } });
    return send(response, 200, { ok: true });
  }
  if (url.pathname.startsWith("/api/")) requestLog.push({ method: request.method, path: url.pathname, scheme: authScheme(request), keyHeader: Boolean(request.headers["x-api-key"]) });

  if (url.pathname.startsWith("/api/v1/auth/")) {
    if (mode === "down") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
    if (mode === "slow") await new Promise((resolve) => setTimeout(resolve, 1500));
    const route = `${request.method} ${url.pathname}`;
    if (route === "POST /api/v1/auth/login") {
      if (request.headers.authorization || request.headers["x-api-key"]) return failure(response, 400, "UNEXPECTED_CREDENTIALS", "Aucun en-tête d'authentification attendu à la connexion.");
      const body = await readJson(request);
      if (loginMode === "503") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
      if (loginMode === "429") return failure(response, 429, "RATE_LIMITED", "Trop de tentatives.");
      if (loginMode === "422") return failure(response, 422, "VALIDATION_ERROR", "Données invalides.");
      if (loginMode === "invalid-body") return send(response, 200, { unexpected: true });
      if (typeof body?.email !== "string" || typeof body?.password !== "string" || body.password.length < 1 || body.password.length > 1024) {
        return failure(response, 422, "VALIDATION_ERROR", "Données invalides.");
      }
      const found = loginMode === "401" ? undefined : accounts.find((item) => item.email === body.email && item.password === body.password);
      if (!found) return failure(response, 401, "INVALID_CREDENTIALS", "Identifiants invalides");
      const token = `jeton-factice-${randomBytes(9).toString("hex")}`;
      tokens.set(token, { email: found.email, expiresAt: Date.now() + expiresIn * 1000, revoked: false });
      lastToken = token;
      return send(response, 200, { access_token: token, token_type: "Bearer", expires_in: expiresIn });
    }
    const record = tokens.get(bearerToken(request) ?? "");
    const valid = record && !record.revoked && record.expiresAt > Date.now();
    if (route === "GET /api/v1/auth/me") {
      if (meMode === "503") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
      if (!valid) return failure(response, 401, "UNAUTHORIZED", "Session absente ou invalide.");
      return send(response, 200, accounts.find((item) => item.email === record.email).profile);
    }
    if (route === "POST /api/v1/auth/logout") {
      if (logoutMode === "503") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
      if (logoutMode === "401" || !valid) return failure(response, 401, "UNAUTHORIZED", "Session absente ou invalide.");
      record.revoked = true;
      response.writeHead(204);
      return response.end();
    }
    return failure(response, 404, "NOT_FOUND", "Introuvable.");
  }

  const commentsRoute = url.pathname.match(/^\/api\/v1\/topics\/(\d+)\/comments$/);
  if (commentsRoute && request.method === "POST") {
    const topicId = Number(commentsRoute[1]);
    const entry = requestLog[requestLog.length - 1];
    if (request.headers["x-api-key"]) return failure(response, 400, "UNEXPECTED_CREDENTIALS", "En-tête x-api-key non pris en charge.");
    const body = await readJson(request);
    entry.keys = body && typeof body === "object" ? Object.keys(body).sort() : []; // noms des champs seulement, jamais le texte
    const header = request.headers.authorization ?? "";
    const isKey = header === `ApiKey ${FEED_KEY}`;
    const record = tokens.get(bearerToken(request) ?? "");
    const valid = record && !record.revoked && record.expiresAt > Date.now();
    if (postMode === "slow") await new Promise((resolve) => setTimeout(resolve, 1500));
    if (postMode === "401" || (!isKey && !valid)) return failure(response, 401, "UNAUTHORIZED", "Clé d'API absente ou invalide.");
    if (postMode === "403") return failure(response, 403, "FORBIDDEN", "Clé révoquée ou scope insuffisant.");
    if (postMode === "404") return failure(response, 404, "TOPIC_NOT_FOUND", "Sujet introuvable.");
    if (postMode === "429") return failure(response, 429, "RATE_LIMITED", "Trop de requêtes.");
    if (postMode === "503") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
    if (postMode === "422") return failure(response, 422, "VALIDATION_ERROR", "Données invalides.");
    if (!topics.some((topic) => topic.id === topicId)) return failure(response, 404, "TOPIC_NOT_FOUND", "Le sujet demandé n'existe pas.");
    if (typeof body?.body !== "string" || body.body.length < 1 || Array.from(body.body).length > 5000) return failure(response, 422, "VALIDATION_ERROR", "Texte invalide.");
    if (body.parent_id !== undefined && body.parent_id !== null) {
      // Règle SYNTHÉTIQUE (le contrat ne dit rien) : le parent doit exister dans le même sujet.
      if (!Number.isInteger(body.parent_id) || body.parent_id <= 0 || !(comments[topicId] ?? []).some((item) => item.id === body.parent_id)) return failure(response, 422, "VALIDATION_ERROR", "Commentaire parent invalide.");
    }
    // L'auteur vient de la session (Bearer). Une clé signerait du nom de son titulaire : le site ne doit jamais le faire.
    const profile = isKey ? undefined : accounts.find((item) => item.email === record.email).profile;
    const who = isKey ? keyOwner : { id: profile.id, username: `identifiant-technique-secret-${profile.id}`, display_name: profile.display_name };
    const created = comment(topicId, nextCommentId++, body.parent_id ?? null, body.body, who, new Date().toISOString());
    (comments[topicId] ??= []).push(created);
    if (postMode === "save-then-drop") return request.socket.destroy(); // enregistré, mais la réponse n'arrive jamais
    return send(response, 201, created);
  }
  if (commentsRoute && request.method === "GET" && request.headers.authorization) {
    // Lecture des commentaires avec la clé factice (mise à jour automatique) : un jeton de membre n'a rien à faire ici.
    if (mode === "down") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
    if (request.headers["x-api-key"] || !request.headers.authorization.startsWith("ApiKey ")) return failure(response, 400, "UNEXPECTED_CREDENTIALS", "Seule une clé est attendue pour cette lecture.");
    if (request.headers.authorization !== `ApiKey ${FEED_KEY}` || keyMode === "401") return failure(response, 401, "UNAUTHORIZED", "Clé d'API absente ou invalide.");
    if (keyMode === "403") return failure(response, 403, "FORBIDDEN", "Clé révoquée.");
    if (keyMode === "503") return failure(response, 503, "UNAVAILABLE", "Service indisponible.");
    return send(response, 200, comments[Number(commentsRoute[1])] ?? []);
  }

  if (request.method !== "GET") return send(response, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "Lecture seule." } });
  if (request.headers.authorization || request.headers["x-api-key"]) return send(response, 400, { error: { code: "UNEXPECTED_CREDENTIALS", message: "Aucune clé attendue." } });
  if (mode === "down") return send(response, 503, { error: { code: "UNAVAILABLE", message: "Service indisponible." } });
  if (mode === "slow") await new Promise((resolve) => setTimeout(resolve, 1500));

  if (url.pathname === "/api/v1/categories") return send(response, 200, categories);
  if (url.pathname === "/api/v1/topics") {
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 20), 100);
    return send(response, 200, { items: topics.slice(0, limit), offset: 0, limit });
  }
  const detail = url.pathname.match(/^\/api\/v1\/topics\/(\d+)(\/comments)?$/);
  if (detail) {
    const id = Number(detail[1]);
    const topic = topics.find((item) => item.id === id);
    if (!topic) return send(response, 404, { error: { code: "TOPIC_NOT_FOUND", message: "Le sujet demandé n'existe pas.", details: null } });
    return send(response, 200, detail[2] ? (comments[id] ?? []) : topic);
  }
  return send(response, 404, { error: { code: "NOT_FOUND", message: "Introuvable.", details: null } });
}).listen(port, "127.0.0.1");
