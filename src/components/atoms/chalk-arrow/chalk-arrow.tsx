import styles from "./chalk-arrow.module.css";

/** Flèche dessinée à la main, du commentaire vers sa réponse. Décorative : « X répond à Y » est écrit. */
export function ChalkArrow() {
  return (
    <svg aria-hidden="true" className={styles.arrow} focusable="false" viewBox="0 0 28 28">
      <path d="M4 2 C3 12 7 20 22 21 M14 13 C18 16 21 19 23 21 C20 23 16 25 13 27" />
    </svg>
  );
}
