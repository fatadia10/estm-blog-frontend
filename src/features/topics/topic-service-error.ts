export type TopicServiceErrorKind = "unavailable" | "invalid-response";

/** Erreur de lecture du service : jamais convertie en données de remplacement. */
export class TopicServiceError extends Error {
  readonly kind: TopicServiceErrorKind;

  constructor(kind: TopicServiceErrorKind, message: string) {
    super(message);
    this.name = "TopicServiceError";
    this.kind = kind;
  }
}
