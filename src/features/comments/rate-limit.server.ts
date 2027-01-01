// Limite de débit en mémoire, par adresse. Module serveur uniquement.
if (typeof window !== "undefined") throw new Error("rate-limit.server ne doit être importé que côté serveur.");

export type RateDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

type Options = { limit: number; windowMs: number; maxEntries: number; now?: () => number };

/**
 * Fenêtre fixe par adresse. Les entrées échues sont retirées à chaque appel et le nombre d'adresses suivies est borné
 * (on retire les plus anciennes) : pas de fuite de mémoire, même si quelqu'un fait varier l'adresse.
 */
export function createRateLimiter({ limit, windowMs, maxEntries, now = Date.now }: Options) {
  const hits = new Map<string, { windowEnd: number; count: number }>();
  return {
    check(address: string): RateDecision {
      const current = now();
      for (const [name, entry] of hits) if (entry.windowEnd <= current) hits.delete(name);
      const entry = hits.get(address);
      if (!entry) {
        hits.set(address, { windowEnd: current + windowMs, count: 1 });
        while (hits.size > maxEntries) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
        return { allowed: true };
      }
      if (entry.count >= limit) return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.windowEnd - current) / 1000)) };
      entry.count += 1;
      return { allowed: true };
    },
    size: () => hits.size,
  };
}

const ADDRESS_PATTERN = /^[0-9a-fA-F:.]{2,45}$/;

/**
 * Adresse du visiteur. Hors d'un proxy de confiance, `x-forwarded-for` est FALSIFIABLE : le visiteur peut y mettre
 * n'importe quelle valeur et contourner la limite. Derrière un proxy qui ajoute sa propre valeur, la DERNIÈRE est celle
 * qu'il a vue ; on la prend (jamais la première, que le client choisit). Valeur absente ou de forme inattendue :
 * seau commun « inconnu » (plus strict, jamais plus permissif).
 */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const candidate = (forwarded ? forwarded.split(",").at(-1) : headers.get("x-real-ip"))?.trim();
  return candidate && ADDRESS_PATTERN.test(candidate) ? candidate : "inconnu";
}
