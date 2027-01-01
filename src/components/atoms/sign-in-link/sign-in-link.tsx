"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./sign-in-link.module.css";

/** « Se connecter » : mène à la page de connexion puis ramène ici. Absent sur la page de connexion elle-même. */
export function SignInLink() {
  const pathname = usePathname();
  if (pathname === "/connexion" || pathname.startsWith("/connexion/")) return null;
  const href = pathname === "/" ? "/connexion" : `/connexion?next=${encodeURIComponent(pathname)}`;
  return <Link className={styles.link} href={href}>Se connecter</Link>;
}
