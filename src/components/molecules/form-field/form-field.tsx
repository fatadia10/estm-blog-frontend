import type { InputHTMLAttributes, Ref } from "react";
import { TextInput } from "@/components/atoms/text-input/text-input";
import styles from "./form-field.module.css";

type FormFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "id" | "aria-describedby" | "aria-invalid"> & {
  id: string;
  label: string;
  /** Message d'erreur du champ : annoncé (role=alert), relié au champ, jamais seulement une couleur. */
  error?: string;
  /** Identifiant d'un message d'erreur général à relier aussi au champ. */
  describedBy?: string;
  inputRef?: Ref<HTMLInputElement>;
};

/** Libellé visible, champ et erreur du champ. */
export function FormField({ id, label, error, describedBy, inputRef, ...inputProps }: FormFieldProps) {
  const errorId = `${id}-erreur`;
  const described = [error ? errorId : undefined, describedBy].filter(Boolean).join(" ") || undefined;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <TextInput {...inputProps} aria-describedby={described} aria-invalid={error ? true : undefined} id={id} ref={inputRef} />
      {error ? <p className={styles.error} id={errorId} role="alert"><span className={styles.prefix}>Erreur : </span>{error}</p> : null}
    </div>
  );
}
