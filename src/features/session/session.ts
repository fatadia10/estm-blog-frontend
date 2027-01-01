import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createAuthClient, type AuthClient } from "./auth-client";
import { isSameOriginRequest, shouldUseSecureCookie } from "./request-security";
import { cookieLifetimeSeconds, type SessionMember } from "./session-mapper";

/** Cookie de session : le jeton opaque du membre. Illisible depuis le navigateur (HttpOnly), jamais journalisé. */
export const SESSION_COOKIE = "estm_session";

/**
 * Adresse du service d'authentification : la même variable serveur que la lecture des sujets.
 * Aucune clé d'API n'est lue ici : seule la session du membre est utilisée.
 */
export function getAuthClient(): AuthClient | undefined {
  const raw = process.env.ESTM_BLOG_API_URL?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return createAuthClient({ baseUrl: url.toString() });
  } catch {
    return undefined;
  }
}

export async function readSessionToken(): Promise<string | undefined> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return value ? value : undefined;
}

export async function startSession(token: string, expiresInSeconds: number): Promise<void> {
  const requestHeaders = await headers();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: shouldUseSecureCookie({
      nodeEnv: process.env.NODE_ENV,
      origin: requestHeaders.get("origin"),
      forwardedProto: requestHeaders.get("x-forwarded-proto"),
      host: requestHeaders.get("host"),
    }),
    maxAge: cookieLifetimeSeconds(expiresInSeconds),
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Refuse une mutation qui ne vient pas du site lui-même (en plus du contrôle d'Origin de Next.js). */
export async function isSameOriginMutation(): Promise<boolean> {
  const requestHeaders = await headers();
  return isSameOriginRequest({
    origin: requestHeaders.get("origin"),
    host: requestHeaders.get("host"),
    forwardedHost: requestHeaders.get("x-forwarded-host"),
    fetchSite: requestHeaders.get("sec-fetch-site"),
  });
}

export type CurrentMember =
  | { status: "anonymous" }
  | { status: "member"; member: SessionMember }
  | { status: "unavailable" };

/**
 * Qui est connecté ? Lecture à chaque requête (aucun cache partagé), seulement si un cookie de session existe.
 * 401 ou jeton expiré : traité comme un visiteur. Service coupé : « unavailable », sans deviner.
 */
export const getCurrentMember = cache(async (): Promise<CurrentMember> => {
  const token = await readSessionToken();
  if (!token) return { status: "anonymous" };
  const client = getAuthClient();
  if (!client) return { status: "unavailable" };
  const outcome = await client.fetchMember(token);
  if (outcome.status === "ok") return { status: "member", member: outcome.member };
  return outcome.status === "unauthorized" ? { status: "anonymous" } : { status: "unavailable" };
});
