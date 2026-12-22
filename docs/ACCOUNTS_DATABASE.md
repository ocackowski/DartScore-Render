# Comptes, profils et historique — intégration Supabase

## Décision d'architecture

Supabase est retenu comme socle de départ pour les comptes et les données partagées de Dart Score.

- **Supabase Auth** gère inscription, connexion, validation d'e-mail, récupération et sessions.
- **Supabase PostgreSQL** conserve profils, clubs, parties, joueurs et statistiques.
- **Le serveur Dart** reste le point de confiance pour enregistrer les résultats et faire évoluer le protocole de jeu.
- Les clients Web et Android utilisent le même contrat fonctionnel. La clé publique Supabase (publishable/anon) peut être utilisée côté client avec RLS ; la clé **service_role/secret reste exclusivement côté serveur**.

L'offre Free convient au développement et aux premiers essais. Avant une commercialisation avec de vrais utilisateurs, prévoir sauvegardes, surveillance, disponibilité et passage à une offre adaptée.

## État actuel

Le compte Supabase est intégré au client Web. La migration `002_save_completed_matches.sql` ajoute une fonction RPC sécurisée, appelée avec la session de l'utilisateur, pour enregistrer atomiquement les parties locales terminées et leurs joueurs. L'historique affiché reste encore local : le chargement cloud, les statistiques consolidées et la sauvegarde des salons en ligne sont des étapes suivantes. Le serveur Dart et son protocole WebSocket restent inchangés.

## Modèle de données

La migration `db/migrations/001_initial.sql` est prévue pour un projet Supabase :

- `auth.users` : identité et authentification gérées par Supabase ; aucun mot de passe n'est stocké dans les tables Dart Score.
- `player_profiles` : pseudo, avatar, club de rattachement ; un profil est créé automatiquement à l'inscription.
- `clubs` et `club_members` : clubs et rôles.
- `match_history` : règles, mode, statut, dates, vainqueur et clé d'idempotence.
- `match_players` : sièges, invités, scores et statistiques individuelles.
- `match_legs` : résultats par manche et set.

Les joueurs invités restent possibles : un siège peut contenir un nom sans compte associé. Si un compte est supprimé, les résultats historiques et le nom du joueur sont conservés.

## Sécurité et RLS

La migration active Row Level Security (RLS) sur toutes les tables applicatives :

- Un joueur ne peut lire et modifier que son propre profil.
- Les utilisateurs authentifiés peuvent lire l'annuaire des clubs ; chaque membre ne lit que sa propre ligne d'adhésion.
- Une partie et ses détails ne sont lisibles que par son créateur ou un joueur inscrit comme participant.
- Les écritures de clubs restent fermées. Pour les parties locales, la migration 002 autorise uniquement une insertion par RPC avec le compte authentifié : le créateur est forcé à `auth.uid()`, les joueurs sont insérés dans la même transaction et la RLS interdit d'ajouter des joueurs à une partie appartenant à quelqu'un d'autre. Aucun secret service_role n'est exposé au navigateur.
- La clé Supabase service role ne doit jamais apparaître dans Git, le navigateur, l'APK ou les variables embarquées dans l'application.

La fonction SQL `can_access_match` évite les références récursives entre politiques RLS. Les tests de sécurité devront vérifier les accès avec deux comptes distincts avant mise en production.

## Contrat API cible

Les routes métier du serveur restent sous `/api/v1`. Les routes d'identité ne seront pas réimplémentées : le client utilisera Supabase Auth et transmettra un jeton d'accès au serveur, qui devra vérifier ce jeton avant toute action protégée.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/v1/me` | Lire le compte et le profil |
| PATCH | `/api/v1/me/profile` | Modifier le pseudo et l'avatar |
| GET | `/api/v1/me/matches` | Historique paginé |
| GET | `/api/v1/me/stats` | Statistiques agrégées |
| POST | `/api/v1/matches` | Enregistrer une partie terminée |
| GET | `/api/v1/matches/{id}` | Lire une partie autorisée |
| DELETE | `/api/v1/me` | Déclencher le processus de suppression du compte |

Inscription, connexion, déconnexion, renouvellement de session et récupération du mot de passe sont fournis par Supabase Auth. Le serveur doit valider les JWT avec les mécanismes officiels Supabase (JWKS ou vérification Auth côté serveur) ; décoder un JWT sans vérifier sa signature n'est jamais suffisant.

## Compatibilité et migration progressive

1. Créer le projet Supabase et conserver les secrets hors du dépôt.
2. Appliquer les migrations SQL dans l'ordre (`001_initial.sql`, puis `002_save_completed_matches.sql`) et vérifier les politiques RLS.
3. Ajouter une couche repository Dart isolée derrière des interfaces ; ne pas mélanger SQL et logique de jeu.
4. Ajouter les routes REST métier et les tests d'intégration.
5. Faire évoluer les messages WebSocket de manière rétrocompatible : les joueurs anonymes continuent de jouer ; un compte authentifié peut associer le résultat à son profil.
6. La sauvegarde des parties locales terminées utilise déjà la RPC `save_completed_match` et une clé d'idempotence ; étendre ensuite ce parcours aux parties en ligne.
7. Connecter le client Web, puis Flutter Android, au même parcours d'authentification et au même contrat API.

Les parties en cours doivent continuer à fonctionner si Supabase est momentanément indisponible. Une panne de la base ne doit pas bloquer le moteur de score local ou un salon déjà démarré.

## Configuration requise (à fournir hors Git)

Côté client :
- URL du projet Supabase.
- Clé publishable/anon uniquement.

Côté serveur :
- URL du projet Supabase.
- Clé service role/secret, stockée dans les variables d'environnement du service.
- Configuration de validation des jetons.

Ne jamais demander ni committer de mot de passe, clé privée ou secret dans le dépôt.

## Critères d'acceptation

- Un compte créé sur le Web peut se connecter sur Android et retrouver le même profil.
- Un utilisateur ne peut pas lire le profil privé, les matchs ou les données d'un autre utilisateur.
- Une partie locale ou en ligne peut être enregistrée une seule fois.
- Les invités restent affichés dans l'historique.
- Les statistiques sont cohérentes avec les parties enregistrées.
- La déconnexion et la révocation de session sont gérées par Supabase Auth.
- Les parties en cours continuent de fonctionner si la base de données est temporairement indisponible.
- Aucun secret serveur n'est présent dans le client ou dans Git.
