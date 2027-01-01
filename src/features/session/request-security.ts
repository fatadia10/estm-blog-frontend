export type RequestOriginInfo = {
  origin: string | null;
  host: string | null;
  forwardedHost: string | null;
  fetchSite: string | null;
  nodeEnv?: string;
};

/**
 * Contrôle complémentaire à celui de Next.js (qui compare déjà Origin et Host pour les Server Actions).
 * Origin présent : son hôte doit être celui du site. Origin absent : refusé si le navigateur déclare une requête intersite.
 */
export function isSameOriginRequest(info: Pick<RequestOriginInfo, "origin" | "host" | "forwardedHost" | "fetchSite">): boolean {
  const hosts = [info.host, info.forwardedHost?.split(",")[0]]
    .map((value) => value?.trim().toLowerCase())
    .filter((value): value is string => Boolean(value));
  if (info.origin === null) return info.fetchSite !== "cross-site" && info.fetchSite !== "same-site";
  let originHost: string;
  try {
    originHost = new URL(info.origin).host.toLowerCase();
  } catch {
    return false;
  }
  return hosts.includes(originHost);
}

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/** `Secure` dès que la requête est en HTTPS ou que le site tourne en production hors machine locale. */
export function shouldUseSecureCookie(info: { nodeEnv?: string; origin: string | null; forwardedProto: string | null; host: string | null }): boolean {
  if (info.forwardedProto?.split(",")[0]?.trim().toLowerCase() === "https") return true;
  if (info.origin?.toLowerCase().startsWith("https://")) return true;
  return info.nodeEnv === "production" && !(info.host && LOCAL_HOSTS.test(info.host));
}
