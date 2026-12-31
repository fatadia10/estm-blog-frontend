# Spec technique — Lot 1 : lire les sujets réels

Statut : validée par l’utilisateur le 2026-12-29.

## 1. Exigences produit

[PRD](../PRD.md) : R01, R02, R03 et R10, plus la correction du contrôle de typage (R05, qualité). Résultat : un visiteur sans compte parcourt les sujets publiés du service ESTM, ouvre un sujet et lit ses commentaires. Chaque sujet montre sa catégorie (nom et couleur). Seul le nom affiché de l’auteur apparaît. Si le service est en panne, une erreur claire est affichée ; jamais de faux sujets.

Décisions de l’utilisateur (validation du lot 1) : pagination plus tard (voir [plan des lots](SOCLE.md#plan-des-lots)) ; correction de `npm run typecheck` incluse ; erreur et jamais d’exemples en cas de panne.

## 2. Périmètre

Inclus :
- lecture publique des catégories, des 20 premiers sujets, du détail d’un sujet et de ses commentaires, via le service (voir [contrat v0.5.1](../api-integration.md)) ;
- adresse `/topics/<numéro>` (numéro = identifiant du service) ;
- états chargement, liste vide, commentaires vides, introuvable et erreur de service, distincts (R05) ;
- retrait du contenu fictif de la chaîne de lecture ;
- correction de l’échec actuel de `npm run typecheck` (`LayoutProps` introuvable dans `src/app/layout.tsx`).

Exclus : connexion, inscription, création de sujet ou commentaire, réponses (R04, R07, R08, R11), médias, pagination, mise en ligne, tout appel d’écriture, toute clé d’API, modification de l’administration centrale.

Surfaces probables (à confirmer par Haby) : `src/domain`, `src/features/topics`, `src/data` (fictif conservé seulement pour les tests), `src/app` (page d’accueil, `topics/[numéro]`, mise en page), composants de carte et de liste, tests, `.env.example` si une variable change. Aucun secret ; `ESTM_BLOG_API_URL` reste côté serveur.

## 3. Décisions techniques

- Solution directe : un accès serveur aux données (dépôt de lecture) appelle le service en GET public, sans clé ni jeton, et convertit ses réponses vers les types du domaine. Alternative : récupération côté navigateur, écartée (adresse du service et erreurs mieux gérées côté serveur).
- Hypothèses validées par l’utilisateur : adresse `/topics/<numéro>` ; résumé tiré du début du texte (le service n’en fournit pas) ; nombre de commentaires retiré des cartes (le service ne le donne pas dans la liste) ; 20 premiers sujets sans pagination (`limit=20`) ; mise en ligne exclue ; seul `display_name` de l’auteur est montré.
- Hypothèse réversible à confirmer : les commentaires s’affichent à plat, dans l’ordre reçu, avec leur auteur ; le regroupement des réponses relève du lot 5.
- Contrats : GET `/api/v1/categories`, `/api/v1/topics?limit=20`, `/api/v1/topics/{id}`, `/api/v1/topics/{id}/comments`. Les erreurs ont la forme `{ error: { code, message } }`. Le champ `username` de l’auteur n’est jamais transmis à l’interface.
- Panne ou réponse invalide : état d’erreur visible avec possibilité de réessayer ; aucune donnée de démonstration en repli. Un 404 du service ou un numéro non valide : page introuvable avec retour à la liste. Distinguer l’erreur de la liste vide.
- Pas de migration, pas de permission nouvelle, pas de donnée réelle dans le dépôt : les tests utilisent des réponses synthétiques simulées.

## 4. Critères d’acceptation

| Id | Condition, action, résultat observable | Preuve attendue |
| --- | --- | --- |
| L1-01 | Service disponible, visiteur sans compte ouvre l’accueil : au plus 20 sujets du service, du plus récent au plus ancien, titre, résumé tiré du début du texte, catégorie, auteur. | Test d’intégration du dépôt avec réponse simulée ; E2E sur l’accueil. |
| L1-02 | Le visiteur ouvre `/topics/<numéro>` d’un sujet existant : titre, texte complet, catégorie, auteur affichés. Rechargement et ouverture directe donnent le même résultat. | Test de page ; E2E avec rechargement. |
| L1-03 | Le détail liste les commentaires du sujet avec leur auteur ; sans commentaire, un message « Aucun commentaire » distinct de l’erreur. | Test de composant ; E2E. |
| L1-04 | `/topics/<numéro inconnu>` ou non numérique : page introuvable avec lien de retour à la liste, sans erreur technique visible. | Test de page ; E2E. |
| L1-05 | Chaque sujet montre le nom et la couleur de sa catégorie, issus du service ; les huit catégories attendues sont reconnues. | Test de conversion ; contrôle visuel de la couleur plus nom textuel. |
| L1-06 | Aucune page ni donnée transmise à l’interface ne contient `username`, courriel, identifiant de connexion, secret ; seul le nom affiché apparaît. | Test unitaire de conversion ; recherche dans le rendu HTML. |
| L1-07 | Service injoignable ou en erreur 5xx : l’accueil et le détail affichent une erreur claire avec « Réessayer » ; aucun sujet fictif n’apparaît. | Test avec service simulé en panne ; E2E avec service coupé ; absence des titres de démonstration. |
| L1-08 | Service disponible mais aucun sujet publié : message de liste vide, distinct de l’erreur. | Test de composant. |
| L1-09 | Chargement : un état de chargement distinct est affiché pendant l’attente. | Test de composant ou E2E. |
| L1-10 | Un sujet ou commentaire masqué par l’administration n’apparaît pas (le service les retire des lectures publiques ; le site ne les réinjecte pas). | Vérification sur réponses simulées ; limite : masquage réel non vérifié sans accès administrateur. |
| L1-11 | Aucune requête d’écriture, aucune clé ni jeton envoyés ; aucune variable `NEXT_PUBLIC_` ajoutée pour le service. | Revue du code et des requêtes ; `npm run check:architecture`. |
| L1-12 | `npm run typecheck` réussit sans erreur ; correction minimale de `LayoutProps` sans désactiver les contrôles. | Sortie de `npm run typecheck` (échec actuel : TS2304 dans `src/app/layout.tsx`). |
| L1-13 | Liste, détail et erreur utilisables au clavier, focus visible, rendu à 375 px. | Parcours clavier ; E2E à 375 px. |
| L1-14 | `npm run check:agent-config`, `check:architecture`, lint, typage, tests, build et E2E passent. | Sorties des commandes. |

## 5. Limites et inconnues

- Résumé coupé au début du texte : la longueur et la coupe (mot entier) sont une décision de design de Haby, sans enjeu métier.
- Au-delà de 20 sujets, les plus anciens ne sont pas accessibles depuis la liste (limite acceptée, pagination au lot 6). Le détail reste ouvrable par son adresse.
- Les commentaires ne sont pas paginés dans le contrat ; un très long fil est affiché en entier.
- Le service peut modifier son contrat : la conversion rejette une réponse inattendue comme une erreur plutôt que d’afficher des données partielles.
- Les tests ne contiennent aucune donnée réelle ; les contrôles manuels sur le service réel restent en lecture et ne copient aucun contenu dans le dépôt.
- Retour arrière : le lot est annulable par retour du commit ; aucune donnée distante n’est modifiée.

## 6. Validation

Validé par : l’utilisateur. Date : 2026-12-29. Périmètre validé : critères L1-01 à L1-14 ; commentaires affichés à plat, pagination plus tard, mise en ligne exclue.

## 7. Vérification indépendante

À remplir par Bineta, un verdict par critère L1-01 à L1-14 : preuve observée ou « non vérifié », en distinguant défaut et limite de preuve.

## 8. Extension après validation : réponses lisibles, style « Le tableau »

Décision de l'utilisateur (2026-12-30), sans spec dédiée : l'hypothèse « commentaires à plat » (§3) est remplacée par un affichage en retrait. Les commentaires sont écrits à même le tableau ; une réponse (`parent_id`) est en craie jaune, en retrait, avec une flèche dessinée et « X répond à Y ». Plafond : au-delà d'un niveau de réponse, plus de retrait supplémentaire. Un `parent_id` inconnu, d'un autre sujet, auto-référent, cyclique ou invalide s'affiche sans plantage (racine, sans « répond à » ; un `parent_id` invalide est lu comme absent ; dans un cycle, une moitié devient la réponse de l'autre). Seul changement de données : `parseComment` tolère un `parent_id` invalide ; aucune requête, URL ni route modifiée. Le style « Le Fil », d'abord essayé, a été refusé et remplacé (voir `docs/design-style-options.md`).
Hors périmètre, inchangé : aucun bouton « Répondre », pas de publication (R11 reste à développer ; la profondeur autorisée à la publication reste à décider), aucun commentaire inventé dans le site (les commentaires de test sont dans `tests/e2e/fake-api.mjs`). Pour un prochain lot : code HTTP 200 sur une page introuvable et titre d'onglet identique partout.
Retouches du 2026-12-31 (visuel seul) : sujet récent souligné en jaune au lieu d'être entouré ; titres soulignés seulement au survol et au focus ; sous-titre « Blog officiel » et « Catégories » ; « ESTM » cliquable sur les pages de sujet. Le titre d'onglet « Blog officiel de l'ESTM » reste inchangé (lot ultérieur).
Preuves : `tests/e2e/tableau.spec.ts` (TB-01 à TB-17) et tests Vitest du fil de commentaires, du mapper et du contraste.
