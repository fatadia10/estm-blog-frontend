export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MAX_LENGTH = 1024;

export type LoginFieldErrors = { email?: string; password?: string };

export type LoginInput = { email: string; password: string };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validation locale avant tout appel au service. Le mot de passe n'est jamais modifié (pas de trim). */
export function validateLoginInput(rawEmail: unknown, rawPassword: unknown): { input: LoginInput; errors: LoginFieldErrors } {
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const errors: LoginFieldErrors = {};
  if (email === "") errors.email = "Saisissez votre adresse e-mail.";
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_SHAPE.test(email)) errors.email = "Cette adresse n’a pas la forme attendue (nom@domaine).";
  if (password === "") errors.password = "Saisissez votre mot de passe.";
  else if (password.length > PASSWORD_MAX_LENGTH) errors.password = `Le mot de passe est trop long (${PASSWORD_MAX_LENGTH} caractères au plus).`;
  return { input: { email, password }, errors };
}
