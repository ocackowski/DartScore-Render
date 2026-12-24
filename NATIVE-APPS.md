# Applications mobiles DartScore

Le projet utilise Capacitor pour créer les applications Android et iOS à partir de l'interface existante dans `web/`. Le site web et ses fonctionnalités restent inchangés.

## Préparation sur Windows

1. Installer Node.js 24 ou supérieur.
2. Installer Android Studio et le SDK Android.
3. Ouvrir PowerShell dans le dossier du dépôt.
4. Installer les dépendances :

   ```powershell
   npm install
   ```

5. Générer le projet Android :

   ```powershell
   npm run android:add
   npm run cap:sync
   npm run android:open
   ```

6. Dans Android Studio, connecter le téléphone Android ou créer un émulateur, puis lancer l'application.

Pour créer un APK de test dans Android Studio : **Build > Build Bundle(s) / APK(s) > Build APK(s)**. Le fichier est généré dans `android/app/build/outputs/apk/debug/`.

## Préparation iOS

Le projet iOS peut être ajouté au dépôt avec :

```powershell
npm run ios:add
npm run cap:sync
```

La compilation, la signature et l'installation iOS nécessitent toutefois macOS et Xcode, ou un service de compilation Mac dans le cloud. Windows seul ne peut pas produire un fichier iOS installable.

L'installation directe sur un iPhone devra ensuite respecter les règles de signature et de provisionnement d'Apple. Aucun compte Apple ni certificat n'est nécessaire pour préparer le code à cette étape.

## Synchroniser les changements web

Après une modification des fichiers de l'application dans `web/`, exécuter :

```powershell
npm run cap:sync
``

Puis reconstruire l'application dans Android Studio ou dans l'environnement Mac/cloud pour iOS.

## Points à valider sur les téléphones

- Connexion et comptes Supabase.
- Parties locales et modes de jeu.
- Salons en ligne.
- Autorisations caméra et assistance de score par caméra.
- Affichage, clavier, navigation et reprise après mise en arrière-plan.

La caméra utilise actuellement l'API navigateur `getUserMedia`. Son autorisation et son fonctionnement devront être vérifiés sur les WebView Android et iOS avant de considérer les applications comme prêtes.
