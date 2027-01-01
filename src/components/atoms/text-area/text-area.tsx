import type { Ref, TextareaHTMLAttributes } from "react";
import styles from "./text-area.module.css";

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { ref?: Ref<HTMLTextAreaElement> };

/** Zone de saisie : écrite à même le tableau, un trait de craie dessous, texte en DM Sans, aucune boîte. */
export function TextArea(props: TextAreaProps) {
  return <textarea className={styles.area} {...props} />;
}
