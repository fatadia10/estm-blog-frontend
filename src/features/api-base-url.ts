/** Adresse du service : variable serveur ESTM_BLOG_API_URL, http(s) seulement. `undefined` si absente ou invalide. */
export function resolveApiBaseUrl(raw: string | undefined = process.env.ESTM_BLOG_API_URL): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
