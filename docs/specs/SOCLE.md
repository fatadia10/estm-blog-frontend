# Spec technique — Socle front React / Next.js

Statut : référence du socle existant, ne vaut pas validation d’un nouveau lot. Exigences : [PRD](../PRD.md).

La base locale couvre la consultation R01–R03 avec des données fictives et les conventions R05–R06. Les comptes R04 et R08, les contributions R07, les réponses R11, les médias R09 et les données distantes R10 restent à raccorder (R10 : lot 1).

## Architecture

- Pages et routes restent dans [`src/app`](../../src/app) ; contrats dans [`src/domain`](../../src/domain) ; données dans [`src/data`](../../src/data) ; accès aux données dans [`src/features`](../../src/features).
- Les composants suivent le modèle mental documenté dans le [guide Atomic Design](../atomic-design.md) : atoms, molecules, organisms, templates, puis pages App Router.
- Les décisions visuelles réutilisables viennent de [`tokens.css`](../../src/styles/tokens.css). Les couleurs de catégories restent des données métier dynamiques.
- Pour une décision visuelle seulement, consulter les [options de styles observées](../design-style-options.md),
  demander et consigner le choix humain ; ne jamais appliquer automatiquement un style.
- Garder les composants serveur par défaut ; introduire un composant client seulement pour un état ou une interaction navigateur réelle.

## Sécurité, interface et tests

- Ne jamais écrire de donnée personnelle réelle, secret, jeton, mot de passe ou clé d’API.
- Garder les clés côté serveur ; toute variable `NEXT_PUBLIC_` est publique. Ne rien journaliser de sensible.
- Préserver HTML sémantique, clavier, focus visible, contrastes lisibles, états utiles et fonctionnement à 375 px.
- Tester au niveau le plus proche : Vitest et Testing Library pour unité/intégration, Playwright pour le navigateur.
- Exécuter `npm run check:agent-config`, `npm run check:architecture`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` et `npm run test:e2e` avant restitution.

## Critères et références

- R01 : liste, détail, état commentaires vide et page introuvable. Conserver le contrat média documenté sans activer de téléversement.
- R02 : les valeurs et couleurs des catégories correspondent à [demo-content.ts](../../src/data/demo-content.ts).
- R03 : vérifier quatre sujets de démo et l’absence de données réelles ou d’information sensible.
- R05 : parcourir au clavier ; vérifier focus visible, erreurs textuelles et rendu à 375 px. À 320 pixels CSS, contrôler la redistribution lorsqu’elle s’applique.
- R06 : ne jamais appliquer automatiquement un style ; une décision visuelle seulement appelle un choix humain.
- R10 : voir le [contrat d’intégration front/API](../api-integration.md), sans annoncer un raccordement non réalisé.

## Plan des lots

Contrat relu en v0.5.1 (29 décembre 2026) : l’inscription (R08) et les réponses aux commentaires (R11) sont désormais proposées. Chaque lot demande sa propre spec validée avant développement.

| Lot | Contenu | Dépend de | État |
| --- | --- | --- | --- |
| 1 | Lire les sujets réels : R01, R02, R03, R10, avec correction de `npm run typecheck` | — | [spec validée](LOT-1-LECTURE.md), committé |
| 2 | Se connecter, compte, déconnexion : R04 (session membre uniquement, sans clé) | 1 | [spec](LOT-2-A-4-PARTICIPATION.md), validé par l’utilisateur le 2026-12-31 (découpage accepté ; hypothèses de la spec acceptées par l’instruction de développer) ; développé, en attente d’essai et de vérification |
| 3 | Commenter un sujet, affichage sans rechargement : R07 (partie commentaire) ; relecture régulière côté serveur (clé `ESTM_BLOG_API_KEY` si utilisable, sinon lecture publique ; mémoire courte et limite par adresse) | 2 | [spec](LOT-2-A-4-PARTICIPATION.md), validé par l’utilisateur le 2027-01-01 ; développé, en attente d’essai et de vérification |
| 4 | Répondre à un commentaire : R11 (écriture ; la lecture des réponses existe déjà) | 3 | [spec](LOT-2-A-4-PARTICIPATION.md), validé par l’utilisateur le 2027-01-01 ; développé, en attente d’essai et de vérification |
| 5 | Créer un sujet : R07 (partie sujet) | 2 | à spécifier (hors de la demande actuelle) |
| 6 | S’inscrire : R08 (code par courriel, puis connexion R04) | 2 | débloqué côté contrat ; à spécifier ; compte de test requis |
| 7 | Pagination de la liste des sujets (le lot 1 affiche les 20 premiers) | 1 | plus tard ; l’API donne offset et limit mais pas de total |
| 8 | Médias : R09 | 5 | service d’envoi non disponible ; en attente |

Proposition du 31 décembre 2026 (à valider) : l’ancien lot 4 « créer un sujet et commenter » est scindé pour livrer d’abord le commentaire, puis la réponse, plus petits à vérifier ; la création de sujet et l’inscription passent après. Ancienne numérotation : 3 inscription, 4 sujet et commentaire, 5 réponses, 6 pagination, 7 médias.

R05 et R06 s’appliquent à chaque lot. La mise en ligne est exclue du lot 1 et demandée séparément.

### Points relevés à la vérification du lot 1, à traiter dans un prochain lot

- **Code HTTP d’une page introuvable** : `/topics/9999`, `/topics/abc` et `/topics/0` répondent 200 avec le contenu « Sujet introuvable » (`noindex` présent). Les robots et le suivi d’erreurs voient un succès ; viser 404.
- **Titre d’onglet** : « Blog officiel de l’ESTM » s’affiche sur l’accueil, les sujets et la page introuvable. Donner à chaque page un titre propre (par exemple le titre du sujet).
