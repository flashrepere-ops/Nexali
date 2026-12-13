# NEXALI — version initiale

## Fonctions présentes
- Inscription et connexion e-mail/mot de passe.
- Connexion Google par popup.
- Profil utilisateur enregistré dans `users/{uid}`.
- Découverte des comptes inscrits.
- Création de conversations directes à deux participants.
- Messages texte Firestore en temps réel.
- PWA installable avec manifeste et service worker.

## Configuration avant utilisation
1. Vérifier que `link-pro-ba81b` est bien le projet Firebase destiné à NEXALI.
2. Dans Firebase Authentication > Sign-in method, activer Email/Password et Google.
3. Dans Authentication > Settings > Authorized domains, ajouter le domaine exact du site GitHub Pages.
4. Dans Firestore Database > Rules, publier le contenu de `firestore.rules`.
5. Déployer tous les fichiers à la racine du dépôt GitHub Pages.

## Schéma Firestore
- `users/{uid}` : profil utilisateur.
- `chats/{chatId}` : `memberIds` (tableau de deux UID triés), `type`, `createdAt`, `updatedAt`, `lastMessage`.
- `chats/{chatId}/messages/{messageId}` : `senderId`, `text`, `type`, `createdAt`.

## Limites de cette livraison
Cette version est le premier noyau réellement branché à Firebase : authentification, profils, discussions directes et messages texte. Les appels, groupes, statuts, médias, notifications push et assistant IA ne sont pas inclus et ne sont pas simulés. Ils seront développés dans des étapes séparées.

Les règles fournies correspondent au schéma ci-dessus et remplacent les règles actuelles si tu les publies. Ne les colle que si cette base est destinée à NEXALI. La configuration Web Firebase est publique par conception ; ne publie jamais de clé privée de compte de service ou de secret serveur.

GitHub Pages doit servir le site en HTTPS pour que le service worker et l'installation PWA fonctionnent.