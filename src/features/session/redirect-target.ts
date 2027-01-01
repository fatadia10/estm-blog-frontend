const HOME = "/";
const MAX_LENGTH = 512;
const PLACEHOLDER_ORIGIN = "http://page-interne.invalid";

/**
 * Cible de retour après connexion : un chemin interne seulement.
 * Tout le reste (adresse externe, `//hote`, `/\hote`, schéma, caractère de contrôle,
 * boucle vers la page de connexion) renvoie à l'accueil : pas de redirection ouverte.
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) return HOME;
  if (/[\u0000-\u0020\u007f\\]/.test(value)) return HOME;
  if (!/^\/(?![/\\])/.test(value)) return HOME;
  let parsed: URL;
  try {
    parsed = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return HOME;
  }
  if (parsed.origin !== PLACEHOLDER_ORIGIN) return HOME;
  if (parsed.pathname === "/connexion" || parsed.pathname.startsWith("/connexion/")) return HOME;
  // La normalisation de l'URL résout « /. », « /.. » et « %2e » : `/.//hote` devient `//hote`. On revalide donc le résultat.
  const normalized = `${parsed.pathname}${parsed.search}`;
  if (!/^\/(?![/\\])/.test(normalized) || parsed.pathname.startsWith("//") || normalized.includes("\\")) return HOME;
  if (/^\/(?:%2f|%5c)/i.test(normalized)) return HOME;
  return normalized;
}
