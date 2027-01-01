# Intégration et identité

## Trois responsabilités

- **Site web** — affiche l’inscription, la connexion, le compte courant et la déconnexion sur son propre domaine. Les pages utilisent les fonctions serveur de Next.js pour les opérations privées.
- **Service central ESTM** — conserve les comptes et les droits. Un compte créé depuis le site doit figurer une seule fois dans l’administration centrale. Cette liste reste réservée à l’administration.
- **Configuration du déploiement** — chaque application possède sa propre configuration serveur. Une clé technique identifie son titulaire. Elle ne représente jamais le membre connecté et ne permet pas de créer des comptes.

## Contrat relu en v0.5.1

Adresse de base de production : https://api-blog-estm.artist-dev.com. Dernière relecture : 29 décembre 2026, lecture seule du contrat public (openapi.json).

| Fonction | Requête | Identité |
| --- | --- | --- |
| Catégories et sujets | GET /api/v1/categories et GET /api/v1/topics (paramètres offset, 0 par défaut, et limit, 20 par défaut, 100 au maximum) | Publique |
| Détail et discussion | GET /api/v1/topics/{topic_id} et GET /api/v1/topics/{topic_id}/comments | Publique |
| Inscription | POST /api/v1/auth/signup puis POST /api/v1/auth/signup/confirm | Aucune ; pas de clé |
| Connexion | POST /api/v1/auth/login | Identifiants du membre |
| Profil et déconnexion | GET /api/v1/auth/me et POST /api/v1/auth/logout | Session Bearer du membre |
| Publication | POST /api/v1/topics et POST /api/v1/topics/{topic_id}/comments | Session du membre (la clé personnelle, schéma alternatif, ferait signer son titulaire) |

Constats utiles au blog :

- **Identifiant de sujet** : entier. Un sujet inexistant répond 404 avec un corps d’erreur `{ "error": { "code", "message", "details" } }`. La liste renvoie `items`, `offset` et `limit`, sans total : on ne sait pas s’il reste des sujets au-delà d’une page pleine.
- **Sujets et commentaires** : la liste de sujets ne donne pas de nombre de commentaires. La liste des commentaires est à plat, sans pagination documentée ; chaque commentaire porte `parent_id` (vide pour un commentaire de premier niveau).
- **Auteur** : l’API fournit `id`, `username` et `display_name`. Le `username` est un identifiant technique de compte : ne jamais l’afficher ; montrer seulement `display_name`.
- **Catégories** : `color_hex` et `name` viennent du service ; elles correspondent aux huit catégories du PRD.

## Inscription (R08) : disponible dans le contrat

Le service propose désormais une inscription publique en deux étapes, sans clé :

1. `POST /api/v1/auth/signup` avec `{ email }`. Réponse 202 avec un message neutre (« Si cette adresse est disponible, un code vous sera envoyé. ») ; un code valable 10 minutes part par courriel. La réponse ne dit jamais si un compte existe déjà. Refus possibles : 422 (adresse invalide), 429 (trop de demandes), 503 (inscription ou courriel indisponible), 502 (échec d’envoi).
2. `POST /api/v1/auth/signup/confirm` avec `{ email, code, password, display_name }` (nom affiché de 1 à 120 caractères). Réponse 201 avec `{ role: "member" }` seulement. Refus possibles : 400 (code non valide), 422, 429, 503.

Conséquences pour le site :

- **Pas de connexion automatique** : la confirmation ne renvoie aucun jeton. Après une création confirmée, le membre se connecte ensuite avec R04.
- **Doublons** : une adresse déjà utilisée n’est pas signalée à l’étape 1 (même réponse 202). Le refus éventuel n’est pas documenté à l’étape 2 ; à observer avec un compte synthétique avant d’annoncer un comportement. Le site n’affiche jamais « adresse déjà utilisée » sans que le service le dise.
- **Idempotence** : aucun mécanisme documenté. Le site empêche le double envoi (bouton désactivé, une seule soumission en cours) ; le contrat ne garantit pas qu’un renvoi du code de confirmation soit sans effet.
- **Indisponibilité** : 502 et 503 produisent une erreur claire, jamais une création affichée comme réussie.
- La présence unique du compte dans la liste centrale ne se vérifie pas depuis le site (liste réservée à l’administration) : preuve par reconnexion et, si besoin, constat de l’administration centrale.

R08 est donc débloqué côté contrat, sous réserve d’une vérification avec une adresse synthétique de test fournie par l’utilisateur. Ne pas détourner les routes d’administration, embarquer de compte privilégié ou simuler la création localement.

## Réponses aux commentaires (R11) : disponible dans le contrat

`POST /api/v1/topics/{topic_id}/comments` accepte `{ body, parent_id }` : `body` de 1 à 5000 caractères, `parent_id` optionnel (entier positif). Les commentaires lus portent `parent_id`. Le contrat ne documente pas : la profondeur maximale des réponses, le refus d’un `parent_id` d’un autre sujet ou masqué (probablement 422 ou 404), ni l’idempotence. Ces points se vérifient avant d’implémenter R11. Un sujet ou un commentaire masqué disparaît des lectures publiques ; supprimer un commentaire supprime ses réponses (action d’administration).

## Connexion, publication et clés personnelles : contrat relu le 31 décembre 2026

Relecture en lecture seule du contrat public (version toujours **0.5.1**, OpenAPI 3.1.0), sans clé, sans jeton, sans écriture ni tentative de connexion. Une requête de pré-vérification CORS (`OPTIONS`, sans effet) a aussi été envoyée. Le numéro de version n’a pas changé, mais le contenu a évolué depuis la relecture du 29 décembre : routes de **clés personnelles** (`/api/v1/auth/api-keys`), `set-password`, rôle `student` et routes d’administration. Ces ajouts ne changent pas les parcours du blog ; ils changent la lecture de `ESTM_BLOG_API_KEY`.

| Sujet | Ce que dit le contrat | Reste inconnu |
| --- | --- | --- |
| Connexion | `POST /api/v1/auth/login`, corps `{ email, password }` (mot de passe 1 à 1024 caractères). 200 : `{ access_token, token_type: "Bearer", expires_in }`. Refus : 401 « Identifiants invalides », 422. | Durée réelle (`expires_in` n’a pas de valeur documentée ; l’en-tête dit « session opaque courte »). Aucun 429 documenté sur la connexion. |
| Profil | `GET /api/v1/auth/me` (Bearer) : `{ id, email, display_name, role }`, rôle parmi `member`, `student`, `super_admin`. 401 sinon. Le courriel s’y trouve : ne jamais le transmettre à l’interface. | — |
| Déconnexion | `POST /api/v1/auth/logout` (Bearer) : 204, 401 si le jeton est déjà invalide. | Le jeton est-il vraiment révoqué côté service ? (non documenté, mais attendu) |
| Rafraîchissement | Aucune route de rafraîchissement ni de prolongation. | Après expiration : nouvelle connexion obligatoire. |
| Commenter | `POST /api/v1/topics/{topic_id}/comments`, corps `{ body (1 à 5000), parent_id (entier > 0, optionnel) }`. 201 renvoie le commentaire avec son `author`. Refus : 401, 403, 404, 422. | 413 et 429 non documentés. Règles de `parent_id` : aucune (même sujet ? profondeur ? masqué ?). |
| Créer un sujet | `POST /api/v1/topics`, corps `{ title (4 à 180), body (10 à 20000), category_id }`. 201, 401, 403, 422. | 429 non documenté. |
| Authentification des écritures | Deux schémas **alternatifs** (« ou ») : session `Authorization: Bearer <jeton>` **ou** clé `Authorization: ApiKey <jeton>`. Les deux passent par le même en-tête `Authorization` : on ne peut donc pas envoyer les deux. | — |
| Doublons | Aucun en-tête `Idempotency-Key` ni équivalent dans le contrat. | Un renvoi crée probablement un second commentaire. |
| Limites de débit | Seuls l’inscription (429) et le média citent 429. | Seuils inconnus. |
| CORS | Une origine étrangère est refusée (« Disallowed CORS origin ») ; méthodes GET et POST, en-têtes `Authorization` et `Content-Type`. | — Le navigateur n’appelle de toute façon pas le service : tout passe par le serveur du site. |

### Clés personnelles et `ESTM_BLOG_API_KEY`

- Un membre connecté crée sa propre clé avec `POST /api/v1/auth/api-keys` (`label`, `scopes` parmi `topics:write` et `comments:write`). Le secret n’est montré qu’une fois. L’administration voit ces clés sous « clés API étudiantes », avec leur **propriétaire** (`owner` : id, courriel, nom affiché), une date d’expiration éventuelle et une date de révocation.
- Les erreurs 401 et 403 des écritures parlent de « clé d’API absente ou invalide » et de « clé révoquée ou scope insuffisant » : la clé est rattachée à une personne et à des droits.
- **Le contrat ne dit pas qui signe un commentaire créé avec une clé.** Rien n’indique une façon d’agir « au nom d’un membre » (aucun en-tête, aucun champ `on_behalf_of`). La lecture la plus probable : l’auteur est le propriétaire de la clé. Cela n’a pas été vérifié, car il faudrait écrire sur le service réel.
- Conséquence : `ESTM_BLOG_API_KEY` ne peut pas servir à publier pour des membres sans les faire signer du nom de son titulaire : **elle n’écrit jamais**. Publier = session du membre (`Bearer`).
- **Usage décidé le 2027-01-01 (à la demande de l’enseignant)** : relecture des commentaires d’un sujet, côté serveur seulement (`Authorization: ApiKey`), pour afficher les nouveaux commentaires sans recharger la page (route du site `/api/topics/<id>/comments`, relecture toutes les 15 s, pause onglet caché, recul en cas d’erreur). Relecture du contrat le 2027-01-01 : `GET /api/v1/topics/{id}/comments` n’exige **aucune** authentification ; la clé n’ajoute aucune capacité de lecture. Clé absente, vide ou refusée (401/403) : la relecture continue **sans en-tête** (lecture publique), au même rythme. La route du site garde les lectures 8 s en mémoire (par sujet, données publiques communes, jamais la clé) et limite chaque adresse à 30 requêtes par minute (429 avec `Retry-After`) ; `x-forwarded-for` n’est fiable que derrière un proxy de confiance. Voir [la spec](specs/LOT-2-A-4-PARTICIPATION.md), D1 et D10.

La lecture publique (lot 1) passe par le service. L’adresse d’un sujet est /topics/<numéro> (numéro = identifiant du service) ; un numéro non entier ou inconnu mène à la page introuvable. En cas de panne, une erreur est affichée : jamais de données de démonstration.

## Configuration et tests

Configurer ESTM_BLOG_API_URL côté serveur. ESTM_BLOG_API_KEY est facultative : elle n’est lue que côté serveur, par le seul module de relecture des commentaires (jamais pour publier). Absente, vide ou refusée, le site relit sans en-tête (lecture publique) ; rien ne s’arrête. `ESTM_BLOG_FEED_CACHE_MS` (0 à 10 000, facultatif) ne sert qu’aux tests de bout en bout. Les requêtes de lecture initiales restent publiques, sans identifiant. Ne jamais envoyer une clé et un jeton de session ensemble. Garder les secrets hors de Git, des journaux, du JavaScript client et des variables NEXT_PUBLIC_.

Conserver le jeton du membre côté serveur et utiliser un cookie de session HttpOnly, Secure en HTTPS et SameSite adapté. Protéger les mutations contre les requêtes intersites. Invalider la session à la déconnexion et isoler les réponses privées du cache partagé.

Traiter séparément 401 (reconnexion), 403 (droits), 404 (introuvable), 422 (saisie), 429 (attente) et les indisponibilités. Pour les médias, consulter GET /api/v1/media/policy. Les limites de taille et de format ne constituent pas un service d’envoi. Prévoir les refus 413 et 415 lorsque le transfert sera disponible.
