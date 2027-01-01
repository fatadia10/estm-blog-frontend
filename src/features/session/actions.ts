"use server";

import { redirect } from "next/navigation";
import { LOGIN_MESSAGES, type LoginErrorKind, type LoginState, type LogoutNotice } from "./login-state";
import { validateLoginInput } from "./login-validation";
import { safeNextPath } from "./redirect-target";
import { endSession, getAuthClient, isSameOriginMutation, readSessionToken, startSession } from "./session";

function failure(kind: Exclude<LoginErrorKind, "validation">, email: string): LoginState {
  return { status: "error", kind, message: LOGIN_MESSAGES[kind], fieldErrors: {}, email };
}

/** Connexion. Le mot de passe n'est ni conservé, ni renvoyé, ni journalisé ; le jeton va seulement dans le cookie HttpOnly. */
export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const { input, errors } = validateLoginInput(formData.get("email"), formData.get("password"));
  if (!(await isSameOriginMutation())) return failure("forbidden", input.email);
  if (errors.email || errors.password) {
    return { status: "error", kind: "validation", message: "Corrigez les champs signalés.", fieldErrors: errors, email: input.email };
  }

  const client = getAuthClient();
  if (!client) return failure("unavailable", input.email);
  const outcome = await client.login(input.email, input.password);
  if (outcome.status === "ok") {
    await startSession(outcome.grant.token, outcome.grant.expiresInSeconds);
    redirect(safeNextPath(formData.get("next")));
  }
  if (outcome.status === "invalid-credentials") return failure("credentials", input.email);
  if (outcome.status === "validation") return failure("rejected", input.email);
  if (outcome.status === "rate-limited") return failure("rate-limited", input.email);
  return failure("unavailable", input.email);
}

/** Déconnexion : le cookie est supprimé même si le service répond 401 ou ne répond pas ; le message reste honnête. */
export async function logoutAction(): Promise<void> {
  if (!(await isSameOriginMutation())) redirect("/");
  const token = await readSessionToken();
  let notice: LogoutNotice = "deconnecte";
  if (token) {
    const client = getAuthClient();
    const outcome = client ? await client.logout(token) : "unavailable";
    notice = outcome === "confirmed" ? "deconnecte" : outcome === "unauthorized" ? "expiree" : "non-confirme";
  }
  await endSession();
  redirect(`/connexion?statut=${notice}`);
}
