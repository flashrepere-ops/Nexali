# NEXALI — version interface verte

## Structure
Conserver exactement cette structure à la racine du dépôt GitHub Pages :
- `index.html`
- `style.css`
- `manifest.webmanifest`
- `service-worker.js`
- `js/app.js`
- `js/firebase.js`
- `js/firebase-config.js`
- `assets/icon.svg`

Les chemins HTML utilisent `./` pour fonctionner dans le sous-dossier GitHub Pages `/Nexali/`.

## Publication
1. Décompresser le ZIP.
2. Remplacer les anciens fichiers par ceux de ce dossier en conservant la structure.
3. Vérifier que GitHub Pages publie la branche `principal` depuis la racine `/`.
4. Ouvrir `https://flashrepere-ops.github.io/Nexali/` puis actualiser.

## Firebase
Le projet Firebase déjà communiqué est configuré dans `js/firebase-config.js`.
Dans Firebase Authentication > Settings > Authorized domains, ajouter `flashrepere-ops.github.io`.
Vérifier que les fournisseurs Email/Password et Google sont activés.

## Important sur Firestore
Ce paquet suppose les collections `users`, `chats` et `chats/{chatId}/messages`.
Ne remplace pas les règles Firestore d'un projet partagé sans les fusionner : d'autres applications du même projet Firebase pourraient en dépendre.

## Fonctions de cette version
- Inscription et connexion e-mail/mot de passe.
- Connexion Google par popup.
- Enregistrement du profil dans `users`.
- Recherche/liste des utilisateurs.
- Création de conversations privées à deux membres.
- Envoi et réception temps réel de messages texte.
- Interface mobile vert émeraude avec bouton NEXALI AI.

Les appels, statuts, partage de médias, notifications push et réponses IA réelles ne sont pas encore implémentés. Le bouton IA est pour l'instant une entrée visuelle avec message d'information.

## Sécurité
La configuration Firebase Web est publique par conception. Ne jamais publier de clé de compte de service ou de clé privée.
