/** Lecture défensive des réponses d'authentification. Aucun courriel ni identifiant technique n'en sort. */

const TOKEN_PATTERN = /^[\x21-\x7e]{1,4096}$/;
const MAX_COOKIE_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
const MAX_SAFETY_MARGIN_SECONDS = 30;

export type MemberRole = "member" | "student" | "super_admin" | "unknown";

/** Ce que le serveur retient du profil. Le courriel et l'identifiant technique sont volontairement absents. */
export type SessionMember = { id: string; displayName: string; role: MemberRole };

export type LoginGrant = { token: string; expiresInSeconds: number };

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

/** `undefined` si la réponse de connexion est inutilisable : aucune session n'est alors créée. */
export function parseLoginGrant(value: unknown): LoginGrant | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const { access_token: token, token_type: type, expires_in: expiresIn } = record;
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return undefined;
  if (typeof type !== "string" || type.toLowerCase() !== "bearer") return undefined;
  if (typeof expiresIn !== "number" || !Number.isFinite(expiresIn) || expiresIn < 1) return undefined;
  return { token, expiresInSeconds: Math.floor(expiresIn) };
}

/** Durée du cookie : celle du service moins une petite marge, plafonnée. */
export function cookieLifetimeSeconds(expiresInSeconds: number): number {
  const margin = Math.min(MAX_SAFETY_MARGIN_SECONDS, Math.floor(expiresInSeconds / 10));
  return Math.max(1, Math.min(expiresInSeconds - margin, MAX_COOKIE_LIFETIME_SECONDS));
}

export function parseMember(value: unknown): SessionMember | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const { id, display_name: displayName, role } = record;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) return undefined;
  if (typeof displayName !== "string" || displayName.trim() === "") return undefined;
  const knownRole: MemberRole = role === "member" || role === "student" || role === "super_admin" ? role : "unknown";
  return { id: String(id), displayName: displayName.trim(), role: knownRole };
}
