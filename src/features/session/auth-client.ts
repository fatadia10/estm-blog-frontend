import { parseLoginGrant, parseMember, type LoginGrant, type SessionMember } from "./session-mapper";

const REQUEST_TIMEOUT_MS = 8000;

export type LoginOutcome =
  | { status: "ok"; grant: LoginGrant }
  | { status: "invalid-credentials" }
  | { status: "validation" }
  | { status: "rate-limited" }
  | { status: "unavailable" };

export type MemberOutcome = { status: "ok"; member: SessionMember } | { status: "unauthorized" } | { status: "unavailable" };

/** `unauthorized` : le service ne reconnaissait déjà plus ce jeton. */
export type LogoutOutcome = "confirmed" | "unauthorized" | "unavailable";

export interface AuthClient {
  login(email: string, password: string): Promise<LoginOutcome>;
  fetchMember(token: string): Promise<MemberOutcome>;
  logout(token: string): Promise<LogoutOutcome>;
}

type AuthClientOptions = { baseUrl: string; fetchImpl?: typeof fetch; timeoutMs?: number };

/**
 * Appels d'authentification, côté serveur seulement. Le jeton du membre est le seul identifiant envoyé
 * (`Authorization: Bearer`) ; aucune clé d'API. Rien n'est journalisé : ni mot de passe, ni jeton, ni corps de réponse.
 */
export function createAuthClient(options: AuthClientOptions): AuthClient {
  const { fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  async function send(path: string, init: { method: "GET" | "POST"; token?: string; json?: unknown }): Promise<Response | undefined> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (init.json !== undefined) headers["Content-Type"] = "application/json";
    if (init.token) headers.Authorization = `Bearer ${init.token}`;
    try {
      return await fetchImpl(`${baseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.json === undefined ? undefined : JSON.stringify(init.json),
        cache: "no-store",
        credentials: "omit",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return undefined;
    }
  }

  return {
    async login(email, password) {
      const response = await send("/api/v1/auth/login", { method: "POST", json: { email, password } });
      if (!response) return { status: "unavailable" };
      if (response.status === 401) return { status: "invalid-credentials" };
      if (response.status === 400 || response.status === 422) return { status: "validation" };
      if (response.status === 429) return { status: "rate-limited" };
      if (!response.ok) return { status: "unavailable" };
      try {
        const grant = parseLoginGrant(await response.json());
        return grant ? { status: "ok", grant } : { status: "unavailable" };
      } catch {
        return { status: "unavailable" };
      }
    },
    async fetchMember(token) {
      const response = await send("/api/v1/auth/me", { method: "GET", token });
      if (!response) return { status: "unavailable" };
      if (response.status === 401) return { status: "unauthorized" };
      if (!response.ok) return { status: "unavailable" };
      try {
        const member = parseMember(await response.json());
        return member ? { status: "ok", member } : { status: "unavailable" };
      } catch {
        return { status: "unavailable" };
      }
    },
    async logout(token) {
      const response = await send("/api/v1/auth/logout", { method: "POST", token });
      if (!response) return "unavailable";
      if (response.status === 401) return "unauthorized";
      return response.ok ? "confirmed" : "unavailable";
    },
  };
}
