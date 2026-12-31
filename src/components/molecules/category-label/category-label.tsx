import styles from "./category-label.module.css";

type CategoryLabelProps = {
  name: string;
};

/** Nom de la catégorie seul : la couleur du service reste dans le domaine mais n'est pas affichée. */
export function CategoryLabel({ name }: CategoryLabelProps) {
  return <p className={styles.label}>{name}</p>;
}
