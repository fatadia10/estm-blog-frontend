import { ChalkButton } from "@/components/atoms/chalk-button/chalk-button";
import { SignInLink } from "@/components/atoms/sign-in-link/sign-in-link";
import styles from "./account-controls.module.css";

export type AccountView =
  | { kind: "anonymous" }
  /** Seul le nom affiché arrive ici : ni courriel, ni identifiant technique, ni jeton. */
  | { kind: "member"; displayName: string }
  | { kind: "unavailable" };

type AccountControlsProps = {
  account: AccountView;
  logoutAction: () => Promise<void>;
};

/** Visiteur : « Se connecter ». Membre : son nom et « Se déconnecter ». Service muet : on le dit, sans deviner. */
export function AccountControls({ account, logoutAction }: AccountControlsProps) {
  return (
    <div aria-label="Compte" className={styles.account} role="group">
      {account.kind === "anonymous" ? <SignInLink /> : null}
      {account.kind === "member" ? (
        <p className={styles.name}><span className={styles.hidden}>Connecté en tant que </span>{account.displayName}</p>
      ) : null}
      {account.kind === "unavailable" ? <p className={styles.note}>Compte momentanément indisponible.</p> : null}
      {account.kind !== "anonymous" ? (
        <form action={logoutAction}><ChalkButton type="submit">Se déconnecter</ChalkButton></form>
      ) : null}
    </div>
  );
}
