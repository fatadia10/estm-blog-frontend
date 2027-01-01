import type { InputHTMLAttributes, Ref } from "react";
import styles from "./text-input.module.css";

type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { ref?: Ref<HTMLInputElement> };

/** Champ de saisie : un seul trait de craie dessous, texte en DM Sans, aucune boîte. */
export function TextInput(props: TextInputProps) {
  return <input className={styles.input} {...props} />;
}
