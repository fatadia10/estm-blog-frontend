// Fausse API locale pour les tests E2E : données entièrement synthétiques.
// GET uniquement. Le mode (ok, down, slow) se change par POST /__mode/<mode> (pilotage du test, pas du site).
import { createServer } from "node:http";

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
