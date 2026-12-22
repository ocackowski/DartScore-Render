# Comptes, profils et historique — fondation technique

## État actuel

Cette livraison ajoute le schéma PostgreSQL initial et ce contrat d'intégration. Elle **n'active pas encore** les comptes dans l'application : le serveur Dart actuel n'a ni couche SQL, ni endpoints HTTP JSON, ni mécanisme d'authentification. Les salons WebSocket existants restent en mémoire et leur protocole n'est pas modifié.

## Objectifs fonctionnels

1. Un joueur peut créer un compte, se connecter et fermer sa session.
2. Son profil (pseudo, avatar, club) est commun au Web et à Android.
3. Les parties terminées peuvent être associées à des comptes, y compris les parties avec invités.
4. L'historique et les statistiques sont consultables sur les deux plateformes.
5. Les comptes et données personnelles peuvent être exportés et supprimés conformément au RGPD.
6. Un club peut gérer ses membres avec des rôles distincts.

## Modèle de données

La migration `001_initial.sql` crée :

- `users` : identité du compte et état.
- `player_profiles` : pseudo et informations de joueur.
- `auth_sessions` : empreintes des jetons de renouvellement, jamais les jetons en clair.
- `clubs` et `club_members` : clubs et rôles.
- `match_history` : règles, mode, statut, dates et vainqueur.
- `match_players` : sièges, invités, scores et statistiques individuelles.
- `match_legs` : résultats par manche et set.

Les joueurs invités restent possibles : un siège de partie peut avoir un nom sans compte associé. Les parties ne doivent pas être perdues si un compte est supprimé.

## Contrat API cible

Toutes les routes sont sous `/api/v1`. Les réponses JSON utilisent des codes HTTP standards et ne renvoient jamais de hash de mot de passe ou de jeton de session.

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/auth/register` | Créer un compte et son profil |
| POST | `/auth/login` | Ouvrir une session |
| POST | `/auth/refresh` | Renouveler la session |
| POST | `/auth/logout` | Révoquer la session courante |
| GET | `/me` | Lire le compte et le profil |
| PATCH | `/me/profile` | Modifier le pseudo et l'avatar |
| GET | `/me/matches` | Historique paginé |
| GET | `/me/stats` | Statistiques agrégées |
| POST | `/matches` | Enregistrer une partie terminée |
| GET | `/matches/{id}` | Lire une partie autorisée |
| DELETE | `/me` | Demander la suppression du compte |

## Règles de sécurité obligatoires

- Utiliser HTTPS en production.
- Ne jamais stocker de mot de passe en clair. Si l'authentification est gérée par Dart, utiliser Argon2id avec paramètres adaptés et une bibliothèque maintenue ; sinon déléguer à un fournisseur d'identité OIDC.
- Générer des jetons aléatoires cryptographiquement sûrs ; ne stocker en base que l'empreinte SHA-256 du jeton de renouvellement. Rotation à chaque renouvellement et révocation à la déconnexion.
- Durées de vie courtes pour les jetons d'accès ; ne pas placer de jetons dans les URL ou les journaux.
- Paramètres SQL liés, validation stricte des entrées, limitation de débit sur inscription/connexion.
- Vérifier l'autorisation sur chaque lecture/modification : un joueur ne peut consulter que ses données et les parties auxquelles il a accès.
- Secrets et chaîne PostgreSQL uniquement dans les variables d'environnement du service, jamais dans Git.
- Prévoir sauvegardes chiffrées, restauration testée, politique de conservation et journalisation sans données sensibles.

## Compatibilité et migration progressive

1. Déployer PostgreSQL et appliquer la migration sans modifier le serveur existant.
2. Ajouter une couche repository isolée derrière des interfaces Dart ; ne pas mélanger SQL et logique de jeu.
3. Ajouter les routes REST et les tests d'intégration avant l'écran de connexion.
4. Faire évoluer les messages WebSocket de manière rétrocompatible : les clients anonymes continuent de jouer ; un compte authentifié peut associer la partie à son profil.
5. Enregistrer une partie uniquement à sa fin, avec un identifiant idempotent pour éviter les doublons en cas de reconnexion.
6. Connecter ensuite le client Web, puis Flutter Android, au même contrat API.

## Points à décider avant l'implémentation de l'authentification

- Fournisseur d'identité : authentification gérée par Dart ou fournisseur OIDC.
- Hébergeur PostgreSQL et stratégie de sauvegarde.
- Politique de validation d'adresse e-mail et de récupération de compte.
- Politique de conservation des données et consentements analytiques.

## Critères d'acceptation

- Deux appareils peuvent se connecter au même compte et retrouver le même profil.
- Une partie locale ou en ligne peut être enregistrée une seule fois.
- Les invités restent affichés dans l'historique.
- Les statistiques sont cohérentes avec les parties enregistrées.
- Un utilisateur ne peut jamais lire les données privées d'un autre utilisateur.
- Une déconnexion révoque le jeton de renouvellement.
- Les parties en cours continuent de fonctionner si la base de données est temporairement indisponible.
