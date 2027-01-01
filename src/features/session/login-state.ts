import type { LoginFieldErrors } from "./login-validation";

export type LoginErrorKind = "validation" | "credentials" | "rejected" | "rate-limited" | "unavailable" | "forbidden";

/** État renvoyé au navigateur après une tentative. Le mot de passe n'y figure jamais ; l'adresse oui, pour la ressaisie. */
export type LoginState =
  | { status: "idle"; email: string }
  | { status: "error"; kind: LoginErrorKind; message: string; fieldErrors: LoginFieldErrors; email: string };

export const INITIAL_LOGIN_STATE: LoginState = { status: "idle", email: "" };

export const LOGIN_MESSAGES: Record<Exclude<LoginErrorKind, "validation">, string> = {
  credentials: "Adresse ou mot de passe incorrect.",
  rejected: "Le service n’a pas accepté ces informations. Vérifiez l’adresse et le mot de passe.",
  "rate-limited": "Trop de tentatives. Patientez un moment avant de réessayer.",
  unavailable: "Le service de connexion est momentanément indisponible. Réessayez dans un instant.",
  forbidden: "Cette demande a été refusée. Rechargez la page puis réessayez.",
};

export type LogoutNotice = "deconnecte" | "expiree" | "non-confirme";

export const LOGOUT_NOTICES: Record<LogoutNotice, string> = {
  deconnecte: "Vous êtes déconnecté.",
  expiree: "Votre session avait déjà expiré. Vous êtes déconnecté.",
  "non-confirme": "Vous êtes déconnecté de ce site. Le service n’a pas confirmé la fermeture de la session : elle expirera d’elle-même.",
};

export function parseLogoutNotice(value: unknown): LogoutNotice | undefined {
  return value === "deconnecte" || value === "expiree" || value === "non-confirme" ? value : undefined;
}
