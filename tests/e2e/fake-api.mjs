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
const comments = {
  25: [
    { id: 1, topic_id: 25, parent_id: null, body: "Premier commentaire synthétique.", author, created_at: "2026-12-02T10:00:00Z" },
    { id: 2, topic_id: 25, parent_id: 1, body: "Réponse synthétique affichée à plat.", author: { ...author, id: 2, display_name: "Autre Membre" }, created_at: "2026-12-02T11:00:00Z" },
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
