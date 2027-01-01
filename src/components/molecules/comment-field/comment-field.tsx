import type { Ref } from "react";
import { TextArea } from "@/components/atoms/text-area/text-area";
import { COMMENT_MAX_LENGTH, countCharacters } from "@/features/comments/comment-validation";
import styles from "./comment-field.module.css";

type CommentFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Identifiant d'un message d'erreur général à relier aussi au champ. */
  describedBy?: string;
  inputRef?: Ref<HTMLTextAreaElement>;
};

/** Libellé visible, zone de saisie, compteur « n / 5000 » (texte, pas seulement une couleur) et erreur annoncée. */
export function CommentField({ id, label, value, onChange, error, describedBy, inputRef }: CommentFieldProps) {
  const count = countCharacters(value);
  const over = count > COMMENT_MAX_LENGTH;
  const errorId = `${id}-erreur`;
  const counterId = `${id}-compteur`;
  const described = [error ? errorId : undefined, counterId, describedBy].filter(Boolean).join(" ");
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <TextArea
        aria-describedby={described}
        aria-invalid={error || over ? true : undefined}
        id={id}
        name="body"
        onChange={(event) => onChange(event.target.value)}
        ref={inputRef}
        value={value}
      />
      <p className={styles.counter} id={counterId}>
        {count} / {COMMENT_MAX_LENGTH} caractères{over ? " : trop long" : ""}
      </p>
      {error ? <p className={styles.error} id={errorId} role="alert"><span className={styles.prefix}>Erreur : </span>{error}</p> : null}
    </div>
  );
}
