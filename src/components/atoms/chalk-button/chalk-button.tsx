import type { ButtonHTMLAttributes } from "react";
import styles from "./chalk-button.module.css";

type ChalkButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

/** Bouton écrit à la craie : texte souligné à la main, sans cadre ni fond. */
export function ChalkButton({ type = "button", ...props }: ChalkButtonProps) {
  return <button className={styles.button} type={type} {...props} />;
}
