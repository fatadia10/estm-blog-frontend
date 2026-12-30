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
| Publication | POST /api/v1/topics et POST /api/v1/topics/{topic_id}/comments | Session du membre pour préserver l’auteur |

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

La lecture publique (lot 1) passe par le service. L’adresse d’un sujet est /topics/<numéro> (numéro = identifiant du service) ; un numéro non entier ou inconnu mène à la page introuvable. En cas de panne, une erreur est affichée : jamais de données de démonstration.

## Configuration et tests

Configurer ESTM_BLOG_API_URL côté serveur. ESTM_BLOG_API_KEY est facultative et réservée aux opérations techniques prévues. Les requêtes publiques n’en ont pas besoin. Ne jamais envoyer une clé et un jeton de session ensemble. Garder les secrets hors de Git, des journaux, du JavaScript client et des variables NEXT_PUBLIC_.

Conserver le jeton du membre côté serveur et utiliser un cookie de session HttpOnly, Secure en HTTPS et SameSite adapté. Protéger les mutations contre les requêtes intersites. Invalider la session à la déconnexion et isoler les réponses privées du cache partagé.

Traiter séparément 401 (reconnexion), 403 (droits), 404 (introuvable), 422 (saisie), 429 (attente) et les indisponibilités. Pour les médias, consulter GET /api/v1/media/policy. Les limites de taille et de format ne constituent pas un service d’envoi. Prévoir les refus 413 et 415 lorsque le transfert sera disponible.
