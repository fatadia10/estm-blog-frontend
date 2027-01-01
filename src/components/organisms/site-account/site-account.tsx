import { AccountControls, type AccountView } from "@/components/molecules/account-controls/account-controls";
import { logoutAction } from "@/features/session/actions";
import { getCurrentMember } from "@/features/session/session";

/** Lit la session à la demande (jamais en cache partagé) et ne transmet à l'interface que le nom affiché. */
export async function SiteAccount() {
  const current = await getCurrentMember();
  const account: AccountView =
    current.status === "member" ? { kind: "member", displayName: current.member.displayName } : { kind: current.status };
  return <AccountControls account={account} logoutAction={logoutAction} />;
}
