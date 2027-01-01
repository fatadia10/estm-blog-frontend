import type { ComponentProps } from "react";
import styles from "./chalk-button.module.css";

type ChalkButtonProps = Omit<ComponentProps<"button">, "className">;

/** Bouton écrit à la craie : texte souligné à la main, sans cadre ni fond. */
export function ChalkButton({ type = "button", ...props }: ChalkButtonProps) {
  return <button className={styles.button} type={type} {...props} />;
}
