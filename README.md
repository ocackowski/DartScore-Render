# Dart Score Club Web

Version web installable depuis le navigateur sur iPhone et Android. Elle comprend la cible tactile, les modes 301, 501 et Cricket, les salons en ligne, un historique local et une assistance photo expérimentale.

## Caméra

Pendant une partie, ouvrir Score par caméra. Autoriser la caméra dans le navigateur, fixer la caméra face à la cible et prendre une référence. Toucher le centre du bull, le bord extérieur du double 20 puis celui du double 6. Après un seul lancer, prendre la seconde photo et vérifier la proposition avant de la confirmer. Les photos sont traitées sur l’appareil. Les mouvements, les ombres et les fléchettes qui se chevauchent peuvent fausser la détection.

Après la calibration, le bouton Démarrer l’autoscoring lance la détection en direct. Les coups sont enregistrés après stabilisation de l’image. À la fin de chaque volée, retirer les fléchettes puis appuyer sur Cible vidée · reprendre. Fermer la fenêtre caméra pour corriger un coup à la main. Le mode direct reste expérimental.

## Utilisation

Ouvrir l’adresse HTTPS du service dans Safari ou Chrome. Sur iPhone, utiliser Partager puis Sur l’écran d’accueil. Sur Android, utiliser le menu du navigateur puis Ajouter à l’écran d’accueil.

Les joueurs ouvrent la même adresse et utilisent le code du salon. L’application Flutter peut rejoindre le même serveur avec son adresse WebSocket. Une connexion Internet est nécessaire pour jouer en ligne. Après une première visite, les fichiers de l’interface sont mis en cache pour les parties locales. Dans le navigateur, le code du salon et le jeton de reprise sont conservés dans la session de l’onglet afin de permettre une reconnexion après un rechargement, tant que le serveur conserve le salon. Ils sont effacés lorsque le joueur quitte volontairement le salon.

## Hébergement

Le Dockerfile construit le serveur Dart et inclut le dossier web. Render peut déployer ce dépôt comme Web Service Docker avec l’offre Free. Le service existant peut être mis à jour avec ces fichiers. Les parties en cours sont conservées en mémoire et disparaissent lors d’un redémarrage.

## Démarrage local

Depuis la racine du dossier, avec le SDK Dart installé

~~~sh
dart server/server.dart
~~~

Ouvrir http://localhost:8080 dans un navigateur. Pour utiliser le téléphone sur Internet, héberger le service avec une adresse HTTPS.
