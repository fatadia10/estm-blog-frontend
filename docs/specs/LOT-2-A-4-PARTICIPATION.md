# Spec technique — Lots 2 à 4 : connexion, commentaires et réponses

Statut : **lot 2 : validé par l’utilisateur le 2026-12-31** (découpage accepté ; hypothèses de la spec acceptées par l’instruction de développer). **Lots 3 et 4 : validés par l’utilisateur le 2027-01-01** (option B de Nafy : la clé sert uniquement à relire les commentaires côté serveur). Rédigée le 31 décembre 2026 par Nafy.

Trois lots livrables et vérifiables l’un après l’autre, décrits dans un seul fichier parce qu’ils partagent la session, le formulaire et la fausse API de test. Le [plan des lots](SOCLE.md#plan-des-lots) en donne l’ordre.

## 1. Exigences produit

[PRD](../PRD.md) du dépôt (sans numéro de version) : R04, la partie commentaire de R07, la partie écriture de R11. R05 et R06 s’appliquent à tout.

- **Lot 2 (R04)** : un membre saisit son adresse et son mot de passe sur le site, retrouve la page qu’il voulait, voit son nom affiché et un moyen de se déconnecter dans l’en-tête. Après déconnexion ou expiration, il doit se reconnecter pour écrire.
- **Lot 3 (R07, commentaire)** : un membre connecté écrit un commentaire sur un sujet ; il apparaît sans recharger la page, signé de **son** nom affiché. En cas de refus, son texte reste disponible et une nouvelle tentative ne crée pas de doublon.
- **Lot 4 (R11, écriture)** : un membre connecté répond à un commentaire ; la réponse est rattachée à ce commentaire (`parent_id`), signée de son nom, affichée en craie jaune avec « X répond à Y » (style existant). Les visiteurs la lisent déjà sans compte.

Décisions de l’utilisateur reprises : le style « Le tableau » est conservé ; la clé `ESTM_BLOG_API_KEY` reste côté serveur ; chaque commentaire porte le nom du membre connecté, **jamais celui de l’utilisateur à sa place**.

## 2. Périmètre

Inclus :
- page de connexion, bouton de connexion et de déconnexion dans l’en-tête, retour à la page demandée ;
- session du membre dans un cookie `HttpOnly` côté serveur ; le jeton n’atteint jamais le JavaScript du navigateur ;
- formulaire de commentaire sur la page d’un sujet (membre connecté) ; message d’invitation à se connecter pour un visiteur ;
- bouton « Répondre » **uniquement** pour un membre connecté, avec formulaire sous le commentaire (lot 4) ;
- états : envoi en cours, succès annoncé, refus (401, 403, 404, 422, 429, indisponibilité), texte conservé ;
- extension de la fausse API des tests (connexion, profil, déconnexion, écriture de commentaires, comptes synthétiques) et nouveaux tests ;
- titre d’onglet propre pour les pages ajoutées.

Exclus (lots ultérieurs ou hors blog) : création de sujet (lot 5), inscription (lot 6), pagination, médias, modification ou suppression d’un commentaire (le contrat n’offre ces actions qu’à l’administration), tout usage des routes `/api/v1/admin/*`, gestion des clés personnelles (`/api/v1/auth/api-keys`) depuis le site, rafraîchissement de jeton (n’existe pas), mise en ligne, nouvelle couleur ou nouveau style.

Actions non autorisées : lire `.env.local` ou tout `.env*` (sauf `.env.example`) ; écrire sur le service réel pour tester ; envoyer la clé d’API ; envoyer clé et jeton ensemble ; poster au nom de l’utilisateur ou de tout autre membre ; créer des comptes ; exposer `email`, `username`, jeton ou mot de passe à l’interface ; ajouter une variable `NEXT_PUBLIC_` pour un secret ou pour le service ; journaliser jeton, mot de passe ou texte des commentaires ; commit sans demande.

Surfaces probables (à confirmer par Haby) : nouveau module serveur de session sous `src/features/session`, nouveau module d’écriture sous `src/features/topics` ou `src/features/comments`, actions serveur sous `src/app`, page `src/app/connexion`, composants (atoms : champ et bouton ; molecules : champ de formulaire, message d’erreur, formulaire de commentaire ; organismes : formulaire de connexion, menu de compte dans `SiteHeader`, liste de commentaires), CSS avec les tokens existants, `tests/e2e/fake-api.mjs`, tests Vitest et Playwright, `.env.example` (commentaire seulement). Les routes de lecture existantes ne changent pas.

## 3. Décisions techniques

Versions réelles : Next.js 16.5.1, React 19.3.1, `cacheComponents` activé (lire la session impose de la placer derrière `<Suspense>` ; guide « authentification avec Cache Components » de la documentation installée).

### Contrat utilisé (v0.5.1, relu le 31 décembre 2026, voir [api-integration](../api-integration.md))

`POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`, `POST /api/v1/topics/{id}/comments` (corps `{ body, parent_id? }`). Les écritures acceptent « session Bearer **ou** `Authorization: ApiKey` » ; les deux utilisent le même en-tête.

### D1. Authentification des écritures : session du membre seulement

- **Solution directe retenue** : chaque écriture envoie `Authorization: Bearer <jeton du membre>`. Le service déduit l’auteur de la session ; le site n’envoie jamais de nom d’auteur. C’est la seule façon documentée de garder « auteur = membre connecté ».
- **Alternative écartée** : écrire avec `ESTM_BLOG_API_KEY`. Cette clé est une clé **personnelle** (créée par un membre, rattachée à lui, avec droits `comments:write` et `topics:write`). Le contrat ne propose aucun moyen d’agir « au nom d’un membre ». Utilisée pour les écritures du site, elle ferait donc signer tous les commentaires par son titulaire, c’est-à-dire l’utilisateur. C’est exactement ce qui est interdit.
- **Usage de la clé décidé le 2027-01-01 (option B)** : à la demande de l’enseignant, `ESTM_BLOG_API_KEY` sert **uniquement à relire les commentaires** d’un sujet, côté serveur, pour les afficher sans recharger la page (D10). Elle n’écrit jamais. Module serveur séparé ; elle n’accompagne jamais un jeton de session : un seul en-tête `Authorization` par requête, `Bearer` (publication) **ou** `ApiKey` (relecture), jamais `x-api-key`.
- Constat du contrat (relu le 2027-01-01) : `GET /api/v1/topics/{id}/comments` n’a **aucune exigence de sécurité** ; la lecture est publique. La clé n’apporte donc aucune capacité de lecture supplémentaire. Elle est utilisée parce que l’enseignant le demande ; si elle est absente ou refusée, la lecture publique resterait possible, mais depuis la correction du 2027-01-01, une clé absente, vide ou refusée ne coupe plus la mise à jour : la relecture continue en lecture publique, sans en-tête (D10).

### D2. Session

- **Solution directe** : Server Action de connexion → appel serveur à `/auth/login` → cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en production (HTTPS), durée = `expires_in` du service moins une marge. Le cookie contient le jeton opaque ; il n’est jamais renvoyé dans une réponse visible du navigateur ni dans une URL.
- Alternatives : (a) stockage côté serveur d’un identifiant de session : ajoute une base ou un cache partagé, disproportionné ici ; (b) jeton dans le stockage du navigateur : exposé à tout script, écarté ; (c) `SameSite=Strict` : déconnecte le membre qui arrive depuis un lien externe, écarté.
- Identité affichée : un accès serveur `getCurrentMember()` appelle `/auth/me` à chaque requête (`no-store`) derrière `<Suspense>` et ne transmet à l’interface que `{ id, displayName }`. Jamais `email`, `role`, jeton.
- Pas de rafraîchissement possible (contrat). À l’expiration ou sur 401 : l’écriture est refusée, le cookie est supprimé (une action serveur peut le faire, pas un rendu), l’interface invite à se reconnecter.
- Déconnexion : appel à `/auth/logout` puis suppression du cookie **même si le service répond 401 ou ne répond pas** ; dans ce dernier cas, un message indique que le service n’a pas confirmé et que le jeton expirera de lui-même.
- Rôles `member`, `student`, `super_admin` : le site traite tout compte connecté comme membre et n’expose aucune fonction d’administration.

### D3. Retour à la page demandée

Paramètre `next` accepté seulement s’il commence par une seule `/` suivie d’un caractère qui n’est ni `/` ni `\`, sans schéma ni domaine ; sinon retour à l’accueil (protection contre la redirection ouverte).

### D4. Protection contre les requêtes intersites et le cache

- Mutations uniquement par Server Actions (POST), qui comparent l’en-tête `Origin` à l’hôte (documentation `data-security`) ; cookie `SameSite=Lax` ; aucune mutation en GET. `allowedOrigins` n’est pas configuré ; à revoir au déploiement derrière un proxy (`x-forwarded-host`).
- Aucune lecture dépendante de la session dans `use cache` ni cache partagé ; les lectures publiques existantes restent sans cookie ni jeton, `no-store`. Une requête d’un visiteur anonyme juste après celle d’un membre ne doit jamais contenir le nom de ce membre.

### D5. Publication sans rechargement (lot 3)

- **Solution directe** : formulaire avec `useActionState`, Server Action qui poste, puis `revalidatePath` du sujet ; Next.js renvoie la liste à jour dans la même réponse, sans rechargement complet. Le commentaire du service (réponse 201, avec son `author`) fait foi.
- **Alternative** : `useOptimistic` pour afficher tout de suite un commentaire provisoire. Écartée au départ : plus d’états (annulation, ordre, faux auteur), gain faible tant que le service répond vite. À ajouter seulement si Bineta ou l’utilisateur trouve l’attente trop longue.
- Accessibilité : pendant l’envoi, le bouton est désactivé et le texte « Publication en cours… » apparaît ; à la réussite, une zone `role="status"` annonce « Votre commentaire est publié » ; le champ est vidé et garde le focus ; le nouveau commentaire a une ancre.

### D6. Pas de doublon, malgré un contrat sans idempotence

Le contrat n’offre ni `Idempotency-Key` ni équivalent. Garde-fous du site, à documenter comme **limites** et non comme garantie :
1. un seul envoi à la fois par formulaire (bouton désactivé, ignore les soumissions pendant l’envoi) ;
2. un refus clair (401, 403, 404, 422, 429) n’a rien créé : le texte est conservé, un nouvel essai est permis ;
3. un résultat **incertain** (délai dépassé, coupure réseau, 5xx) : le site ne renvoie pas à l’aveugle. Avant l’envoi il note les identifiants déjà publiés sur le sujet ; après, il relit et cherche un commentaire de **même auteur (id), même texte, même parent, créé après le début de l’envoi (marge d’horloge de 5 s seulement) et dont l’identifiant n’était pas déjà connu**. Trouvé : traité comme publié. Sinon (y compris le même texte publié avant) : message « Nous ne savons pas si votre commentaire est publié. Vérifiez la liste puis réessayez » ; le texte reste, jamais de succès silencieux.
Risque résiduel : deux clics sur deux appareils, ou une coupure juste après l’enregistrement et avant la relecture. Le membre ne peut pas supprimer son commentaire (administration seulement).

### D7. Réponses (lot 4)

- Corps `{ body, parent_id }` ; `parent_id` vient d’un argument de l’action lié au commentaire cliqué, revalidé comme entier positif ; le texte du parent n’est pas repris du navigateur.
- **Hypothèse réversible** : le site permet de répondre à n’importe quel commentaire ; l’affichage plafonne déjà le retrait (spec du lot 1, §8). Le contrat ne dit rien sur la profondeur, ni sur un `parent_id` d’un autre sujet ou masqué ; le site traite un refus 422 ou 404 par « Le commentaire auquel vous répondez n’est plus disponible » avec texte conservé. À vérifier sur le service réel par l’utilisateur (§5, B3).
- « Répondre » n’apparaît que pour un membre connecté, nommé « Répondre à <nom affiché> » pour les lecteurs d’écran. Un visiteur voit une seule invitation « Connectez-vous pour participer » au niveau du sujet, pas un bouton par commentaire.
- Ordre de lecture et focus : le formulaire s’ouvre juste après le commentaire visé et reçoit le focus ; à la fermeture ou après publication, le focus retourne sur le bouton ou sur la nouvelle réponse.

### D8. Gestion de la clé et des secrets

- `ESTM_BLOG_API_KEY` : variable serveur seulement, lue dans un seul module (`src/features/comments/comment-feed.server.ts`, protégé contre l’import côté navigateur), jamais exportée, jamais passée en propriété à l’interface, jamais dans une variable `NEXT_PUBLIC_`, jamais écrite dans le dépôt (tests : clé factice assemblée dans `tests/support/fake-credentials.mjs`, pour qu’aucun fichier ne contienne de valeur ressemblant à un secret sans affaiblir `check:agent-config`), jamais journalisée. Le fichier `.env.local` n’est jamais lu par les agents : c’est le site qui le charge.
- Jeton de session et mot de passe : jamais journalisés ni renvoyés dans l’état d’une action ; le mot de passe n’est pas réaffiché après erreur ; les messages d’erreur sont écrits par le site (par code HTTP), pas copiés du service.

### D10. Mise à jour sans rechargement : relecture avec la clé (lots 3 et 4)

- Le navigateur appelle `GET /api/topics/<id>/comments`, route **de notre site** (jamais l’API centrale). Le serveur relit le service avec `Authorization: ApiKey …` (clé côté serveur) et ne renvoie que les champs publics du mapper (jamais `username`, `is_hidden`, courriel, ni la clé), avec `Cache-Control: no-store` pour le navigateur.
- **Clé absente, vide ou refusée (401 ou 403)** : la relecture se fait **sans aucun en-tête** (lecture publique, comme la lecture initiale) et continue au même rythme ; jamais `Bearer` ni `ApiKey` ensemble. Une clé refusée est réessayée à chaque lecture (au plus une par fenêtre de cache), donc un oubli réparé est repris seul.
- **Mémoire courte du serveur** : 8 s par sujet (mémoire du processus, données publiques communes à tous, jamais liée à une session, jamais la clé), une seule requête sortante par sujet et par fenêtre (les demandes simultanées sont regroupées), 200 sujets au plus ; seuls les résultats « ok » et « introuvable » sont gardés, jamais une panne. Un numéro de sujet invalide est refusé (404) avant tout appel sortant. Réglage facultatif `ESTM_BLOG_FEED_CACHE_MS` (0 à 10 000), réservé aux tests de bout en bout.
- **Limite par adresse** : 30 requêtes par minute (le rythme normal est de 4) ; au-delà, 429 avec `Retry-After`. Table en mémoire, entrées échues retirées à chaque appel, 5 000 adresses au plus. L’adresse vient du **dernier** élément de `x-forwarded-for` (ajouté par le proxy le plus proche) ou de `x-real-ip` ; valeur absente ou de forme inattendue : seau commun. **Hors d’un proxy de confiance, `x-forwarded-for` est falsifiable** : la limite ne protège alors que contre un usage maladroit, pas contre un attaquant.
- Rythme : une relecture toutes les 15 s après l’arrivée sur la page (aucune au chargement), une seule requête à la fois, enchaînement par minuteur (pas de rafale), pause quand l’onglet est caché et reprise au retour, recul doublé à chaque échec (30 s, 60 s, plafond 120 s), patience de la durée demandée par `Retry-After` après un 429 (sans message alarmant ni compte d’échec), arrêt propre au démontage.
- Service en panne : trois échecs de suite affichent « momentanément interrompue », reprise automatique au retour du service. Adresse du service non configurée : aucune relecture, l’interface dit que les nouveaux commentaires apparaissent après un rechargement.
- Fusion : union par identifiant, sans doublon avec un commentaire publié à l’instant ; un commentaire déjà affiché n’est jamais retiré par la relecture.

### D9. Interface « Le tableau »

Aucune nouvelle couleur ni boîte : champs matérialisés par un trait de craie (contraste d’un trait ≥ 3:1), libellés visibles, Caveat pour titres et boutons, DM Sans pour le texte saisi. Erreurs annoncées par un texte « Erreur : … » (pas seulement une couleur) dans une zone `role="alert"` ; `aria-invalid` et `aria-describedby` sur le champ en cause ; focus placé sur le premier champ en erreur. Cibles ≥ 44 px, focus visible, rien ne déborde à 360 px, animations d’écriture désactivées sous `prefers-reduced-motion`. États de chargement, d’erreur, de liste vide et de page introuvable existants conservés.

## 4. Critères d’acceptation

Preuve : « unité » = Vitest ; « E2E » = Playwright avec la fausse API étendue ; « manuel réel » = vérification de l’utilisateur avec un compte de test (voir §5).

### Lot 2 — connexion

| Id | Condition, action, résultat observable | Preuve attendue |
| --- | --- | --- |
| L2-01 | Visiteur anonyme : l’en-tête propose « Se connecter » ; aucune action d’écriture n’est visible. | E2E |
| L2-02 | Identifiants valides sur `/connexion` : retour à la page demandée (`next` valide), l’en-tête montre le nom affiché du membre et « Se déconnecter ». | E2E avec compte synthétique |
| L2-03 | `next` hostile (`//autre.test`, `https://…`, `/\autre`) : retour à l’accueil, jamais de redirection externe. | Unité du validateur ; E2E |
| L2-04 | Mauvais identifiants (401) : message unique « Adresse ou mot de passe incorrect », mot de passe vidé, adresse conservée, erreur annoncée. | E2E ; test d’annonce `role="alert"` |
| L2-05 | Champ vide ou adresse invalide : erreur au champ, sans appel au service si la validation locale suffit ; 422 du service traité de même. | Unité ; E2E |
| L2-06 | 429, 5xx ou service coupé à la connexion : message d’attente ou d’indisponibilité, saisie conservée, aucune session créée. | E2E (modes de panne) |
| L2-07 | Le jeton n’apparaît ni dans le HTML, ni dans l’état RSC, ni dans les URL, ni dans `document.cookie` ; le cookie est `HttpOnly`, `SameSite=Lax`, `Path=/` (et `Secure` en production). | E2E (inspection des cookies et du HTML) ; revue |
| L2-08 | Déconnexion : le cookie disparaît, l’en-tête repasse à « Se connecter », la fausse API a reçu `POST /auth/logout`. Si le service répond 401 ou est coupé, le membre est tout de même déconnecté du site, avec un message honnête. | E2E |
| L2-09 | Session expirée (fausse API) : la page se comporte comme anonyme, aucune erreur technique ; l’écriture invite à se reconnecter. | E2E |
| L2-10 | Après le passage d’un membre, une requête sans cookie ne contient ni son nom ni son jeton (isolation du cache). | E2E : deux contextes de navigateur |
| L2-11 | Les lectures publiques (accueil, sujet) n’envoient toujours ni clé ni jeton. | Test de la fausse API sur les en-têtes ; test du dépôt de lecture |
| L2-12 | Formulaire utilisable au clavier, libellés associés, `autocomplete` (`email`, `current-password`), focus visible, cibles ≥ 44 px, 360 px sans débordement. | E2E 360 px et clavier ; contrôle de contraste |

### Lot 3 — commenter

| Id | Condition, action, résultat observable | Preuve attendue |
| --- | --- | --- |
| L3-01 | Membre connecté sur un sujet : un formulaire « Votre commentaire » (1 à 5000 caractères, compteur) est présent ; le visiteur voit à la place une invitation à se connecter, avec retour au même sujet. | E2E |
| L3-02 | Publication valide : le commentaire apparaît dans la liste **sans rechargement complet** (la page n’est pas rechargée : marqueur posé dans la page conservé), signé du nom affiché du membre, à la bonne place chronologique. | E2E avec marqueur de non-rechargement |
| L3-03 | Deux membres distincts (A puis B) publient : chaque commentaire porte son propre nom ; aucun ne porte le nom de l’utilisateur ni de l’autre. | E2E ; la fausse API dérive l’auteur du jeton |
| L3-04 | Toute requête d’écriture sortante porte `Authorization: Bearer` et jamais `ApiKey`, `x-api-key` ni clé ; le corps n’a aucun champ d’auteur ; aucune requête ne porte jamais le jeton et la clé ensemble. | Test de la fausse API (journal des requêtes, schémas seulement) ; unité |
| L3-05 | `ESTM_BLOG_API_KEY` n’est lue que par le module serveur de relecture ; aucune variable `NEXT_PUBLIC_` ajoutée ; rien de sensible dans les journaux. | Recherche ; `npm run check:architecture` |
| L3-13 | La clé n’apparaît ni dans le HTML, ni dans les données de page (RSC), ni dans les scripts, cookies ou stockages du navigateur, ni dans la réponse de la route de relecture. | E2E (clé factice) |
| L3-14 | Avec la clé : un commentaire d’un autre membre apparaît sans recharger, au rythme modéré (rien avant l’intervalle, une relecture par intervalle, pas de doublon avec un commentaire publié à l’instant). La relecture n’envoie que `ApiKey` (ou rien en repli), jamais de jeton. | E2E avec horloge simulée ; unité du rythme |
| L3-15 | Clé refusée (401 ou 403), absente ou vide : la relecture continue **sans en-tête** (lecture publique) et réussit, au même rythme, sans message d’erreur. Service coupé : recul progressif, message d’interruption, reprise. Onglet caché : aucune requête. | E2E (clé refusée : journal `["none","ApiKey","none",…]`, coupure) ; unité (absente, vide, refusée, onglet caché) |
| L3-16 | La route de relecture ne renvoie que les champs publics (`id`, `topicId`, `parentId`, `author`, `body`, `publishedAt`), en `no-store`, et 404 pour un identifiant invalide. | E2E ; unité |
| L3-17 | Mémoire courte de la route : deux demandes rapprochées = une seule requête sortante ; expirée après la fenêtre ; une panne n’est pas mémorisée ; mémoire bornée ; un numéro de sujet invalide ne déclenche aucun appel sortant ; la clé n’est ni dans la mémoire ni dans la réponse. | Unité (`comment-feed.server.test.ts`) ; E2E (journal de la fausse API) |
| L3-18 | Limite par adresse : au-delà de 30 requêtes par minute, 429 avec `Retry-After` et sans appel sortant ; entrées échues retirées, table bornée ; le navigateur patiente le temps demandé sans message alarmant. | Unité (`rate-limit.server.test.ts`, `route.test.ts`, hook) ; E2E (429 simulé côté navigateur) |
| L3-19 | Un commentaire n’est reconnu « déjà publié » après un résultat incertain que s’il est créé après l’envoi (marge de 5 s) ET absent du fil connu avant l’envoi ; le même texte publié avant donne l’erreur, le texte reste. | Unité (`duplicate.test.ts`, `actions.test.ts`) ; E2E (« Merci beaucoup ! » puis 503) |
| L3-20 | « Votre commentaire est publié. » (ou « réponse ») est annoncé en `role=status`, disparaît après 6 s, le minuteur est nettoyé au démontage et quand un nouvel envoi démarre ; aucune animation. | Unité (minuteurs simulés) ; E2E |
| L3-06 | Texte vide ou d’espaces, ou plus de 5000 caractères : refus local clair, texte conservé, aucun appel au service. | Unité ; E2E |
| L3-07 | 401 à l’envoi : texte conservé, session supprimée, invitation à se reconnecter ; après reconnexion, le texte est retrouvé. | E2E |
| L3-08 | 403, 404 (sujet disparu), 422, 429 : un message distinct pour chacun, texte conservé, nouvelle tentative possible. | E2E par code |
| L3-09 | Service coupé ou lent après envoi (résultat incertain) : pas de renvoi automatique ; si le commentaire existe déjà (même auteur, même texte, après l’envoi), il est traité comme publié sans second envoi ; sinon message d’incertitude et texte conservé. | E2E avec fausse API « enregistre puis coupe » ; unité de la détection |
| L3-10 | Double clic ou Entrée répétée : un seul commentaire créé. | E2E (compteur de la fausse API) |
| L3-11 | Pendant l’envoi, état « Publication en cours… » visible et annoncé ; à la réussite, annonce `role="status"` ; le focus ne se perd pas. | E2E ; test d’annonce |
| L3-12 | Les états de chargement, d’erreur, de liste vide et de page introuvable du sujet restent inchangés ; 360 px, focus visible, `prefers-reduced-motion`, aucune nouvelle couleur ni boîte. | E2E ; test des tokens et du contraste existant |

### Lot 4 — répondre

| Id | Condition, action, résultat observable | Preuve attendue |
| --- | --- | --- |
| L4-01 | Visiteur anonyme : aucun bouton « Répondre » ; une seule invitation à se connecter au niveau du sujet. | E2E |
| L4-02 | Membre connecté : « Répondre à <nom> » sous chaque commentaire ; le formulaire s’ouvre sous le commentaire visé et reçoit le focus. | E2E ; test clavier |
| L4-03 | Réponse publiée : requête avec le bon `parent_id` ; la réponse apparaît sous son parent, en craie jaune, avec « X répond à Y », sans rechargement, signée du membre connecté. | E2E ; journal de la fausse API |
| L4-04 | Réponse à une réponse, à plus de deux niveaux : l’affichage ne décale pas davantage ; l’ordre de lecture reste parent puis réponses chronologiques. | E2E ; test existant du fil de commentaires |
| L4-05 | `parent_id` refusé (422 ou 404 simulés : parent masqué, autre sujet) : message « Le commentaire auquel vous répondez n’est plus disponible », texte conservé. | E2E |
| L4-06 | Les garde-fous du lot 3 (Bearer seul, pas de doublon, 401/403/429, résultat incertain) s’appliquent aux réponses. | Tests des lots 3 repris pour les réponses |
| L4-07 | Fermeture du formulaire (Échap ou « Annuler ») : focus de retour sur « Répondre » ; ouverture d’un second formulaire : le premier se ferme, le texte saisi n’est pas perdu sans avertissement. | E2E |
| L4-08 | Noms très longs et mots interminables dans une réponse : rien ne déborde à 360 px. | E2E (données synthétiques existantes) |

### Tous les lots

| Id | Condition, action, résultat observable | Preuve attendue |
| --- | --- | --- |
| G-01 | `npm run check:agent-config`, `check:architecture`, lint, typage, tests unitaires, build et E2E passent. | Sorties des commandes |
| G-02 | Aucune donnée réelle, secret ou clé dans le dépôt ; `.env.local` non lu ; comptes et mots de passe de test clairement synthétiques. | Revue ; recherche |
| G-03 | Aucune requête d’écriture vers le service réel pendant les tests automatiques. | Configuration des tests (service = fausse API) |

## 5. Limites et inconnues

### Blocages et décision humaine

- **B1 — Clé ESTM_BLOG_API_KEY (résolu le 2027-01-01).** Clé personnelle, schéma alternatif à la session, aucun moyen d’écrire au nom d’un autre membre : elle n’écrit donc jamais (D1). L’enseignant demande de l’utiliser : elle sert à la relecture côté serveur (D10). Limite : la lecture des commentaires est publique dans le contrat, la clé n’y ajoute rien ; son absence ou son refus est donc sans conséquence (repli en lecture publique).
- B2 — Un compte de test : aucun test ne peut utiliser un vrai compte sans que l’utilisateur ou l’enseignant en fournisse un (adresse et mot de passe jamais enregistrés dans le dépôt).
- B3 — Vérification sur le service réel, **par l’utilisateur seulement**, un commentaire de test sur un sujet de test désigné : auteur = membre connecté, règle de `parent_id` (autre sujet, masqué, profondeur), effet d’un renvoi (doublon), valeur réelle de `expires_in`. Un commentaire posté ne peut pas être supprimé par le membre (administration seulement) : ne pas le faire sans accord de l’enseignant.

### Ce que le contrat ne permet pas ou ne dit pas

- Pas d’idempotence : les doublons ne sont pas empêchés par le service (D6).
- Pas de rafraîchissement de jeton : à l’expiration, nouvelle connexion obligatoire ; durée réelle inconnue.
- Pas de 429 documenté sur la connexion, les commentaires et les sujets ; traité de façon défensive.
- Règles de `parent_id`, profondeur maximale, réponse à un commentaire masqué : non documentées.
- Aucune route pour modifier ou supprimer son propre commentaire.
- Aucun moyen d’écrire « au nom » d’un membre avec la clé.
- Pas d’inscription depuis ce lot : prévue au lot 6 (le contrat la propose).

### Hypothèses réversibles

- Cookie de session `SameSite=Lax`, durée alignée sur `expires_in`.
- Mise à jour par revalidation, sans `useOptimistic`.
- Réponse possible à tout commentaire, retrait plafonné à l’affichage.
- Brouillon conservé jusqu’à la reconnexion : dans la page tant qu’elle reste ouverte ; une sauvegarde dans le stockage de session du navigateur (texte du membre, effacée à la déconnexion et après publication) est proposée pour le cas d’une reconnexion en changeant de page. À valider.

### Risques et retour arrière

- Un jeton dans un cookie `HttpOnly` reste utilisable par le navigateur du membre ; mitigations : `SameSite`, `Secure`, durée courte, déconnexion.
- La relecture « résultat incertain » peut se tromper (un commentaire identique légitime juste avant) ; limitée à même auteur, même texte, après l’envoi.
- Les commentaires de test sur le service réel sont durables ; d’où l’absence de tests réels automatiques.
- Retour arrière : annuler le commit du lot ; le site revient en lecture seule. Aucune donnée distante n’est modifiée par les tests automatiques.

## 6. Validation

Lot 2 : validé par l’utilisateur le 2026-12-31 ; critères L2-01 à L2-12 inchangés. Lots 3 et 4 : validés par l’utilisateur le 2027-01-01, avec la décision sur la clé (relecture côté serveur seulement, option B), complétée le 2027-01-01 par cinq corrections demandées après vérification (doublon, repli en lecture publique, mémoire courte et limite par adresse, valeurs factices, disparition du message) ; critères L3-01 à L3-20 et L4-01 à L4-08.

## 7. Vérification indépendante

À remplir par Bineta, un verdict par critère L2-01 à L4-08 et G-01 à G-03 : preuve observée ou « non vérifié », en distinguant défaut et limite de preuve. Sans compte de test réel, les vérifications sur le service réel (B3) sont « non vérifié » par construction.

### Comment tester sans compte ni clé réels

La fausse API locale (`tests/e2e/fake-api.mjs`, entièrement synthétique) est étendue : `POST /auth/login` (deux comptes synthétiques A et B, jetons opaques inventés, `expires_in` court réglable), `GET /auth/me`, `POST /auth/logout`, `POST /topics/{id}/comments` (auteur dérivé du jeton, refus 401 sur `ApiKey` ou en-tête combiné, vérification de `parent_id`), un journal des requêtes (méthode, chemin, schéma d’authentification, jamais le jeton ni le texte) et des commandes de test pour forcer 401, 403, 404, 422, 429, 503, lenteur, expiration et « enregistre puis coupe ». Les lectures publiques refusent toujours les identifiants (invariant du lot 1). Les mots de passe de test sont des chaînes inventées, jamais réelles.
