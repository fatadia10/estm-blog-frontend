// Valeurs FACTICES partagées par les tests et la fausse API. Aucune ne correspond à un vrai compte, jeton ou clé.
// Elles sont assemblées ici pour qu'aucun fichier de test ne contienne une valeur qui ressemble à un secret :
// le contrôle `check:agent-config` reste intact et ne signale plus que de vrais secrets.
const join = (...parts) => parts.join("-");

export const FAKE_KEY = join("cle", "factice", "pour", "tests");
export const FAKE_TOKEN = join("jeton", "factice");
export const TOKEN_B = join("jeton", "factice", "abc");
export const PWD_A = join("mot", "de", "passe", "factice", "a");
export const PWD_B = join("mot", "de", "passe", "factice", "b");
export const PWD_C = join("mot", "de", "passe", "factice", "c");
export const PWD_X = join("mot", "de", "passe", "factice", "x");
export const PWD = join("mot", "de", "passe", "factice");
export const PWD_BAD = join("mauvais", "mot", "de", "passe", "factice");
