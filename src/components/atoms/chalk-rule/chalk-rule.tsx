import styles from "./chalk-rule.module.css";

export type ChalkShape = "rule" | "underline" | "dotted" | "scribble" | "short";

type ChalkRuleProps = {
  shape?: ChalkShape;
};

const PATHS: Record<ChalkShape, string> = {
  rule: "M2 6 C40 3 80 9 130 5 S230 4 280 7 S360 4 398 6",
  underline: "M3 8 C60 3 150 10 250 6 S340 4 397 2 M24 12 C120 9 220 13 330 10",
  dotted: "M2 6 C40 3 80 9 130 5 S230 4 280 7 S360 4 398 6",
  scribble: "M2 7 L30 2 L55 11 L85 2 L110 11 L140 2 L170 11 L200 2 L230 11 L260 2 L290 10 L320 3 L350 10 L398 6",
  short: "M2 6 C20 3 50 9 78 5",
};

/** Trait de craie irrégulier, purement décoratif : sépare, souligne ou signale un état. */
export function ChalkRule({ shape = "rule" }: ChalkRuleProps) {
  return (
    <svg aria-hidden="true" className={`${styles.stroke} ${styles[shape]}`} focusable="false" preserveAspectRatio="none" viewBox="0 0 400 14">
      <path d={PATHS[shape]} />
    </svg>
  );
}
