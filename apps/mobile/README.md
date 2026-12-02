# Intentional — application mobile

Front-end de l'app Intentional (lot MVP du cahier des charges v1.1), réalisé à partir des maquettes Claude Design (`../project/Intentional App.dc.html`).

- **Stack (§4)** : React Native + Expo SDK 57, TypeScript `strict`, Expo Router, TanStack Query, `react-native-maps`, Montserrat via `@expo-google-fonts`.
- **Design system** : `src/design-system/theme.ts`, avec les tokens Clair / Tamisé / Sombre. Chaque couple texte/fond est vérifié AA par un test.
- **Données** : un client typé qui suit les routes `/api/v1` (§6). Par défaut, l'app tourne sur une API simulée en mémoire, puisque le backend FastAPI n'existe pas encore.

## Démarrer

```bash
cd mobile
npm install
cp .env.example .env.local   # facultatif
npx expo start               # i = iOS, a = Android, w = web
```

Sur téléphone, le plus simple est **Expo Go** (App Store / Play Store), dans sa version compatible avec le SDK 57 : tous les modules natifs utilisés (cartes, contacts, localisation, SecureStore, expo-image, expo-crypto) y sont inclus. Même Wi-Fi que l'ordinateur, puis scanne le QR code affiché par `npx expo start` (appareil photo sur iOS, app Expo Go sur Android). Si les réseaux diffèrent : `npx expo start --tunnel`.

Si Expo Go refuse le projet (version de SDK différente), passe par un **development build** : `npx expo run:ios` (Mac + Xcode), `npx expo run:android` (Android Studio), ou `npx eas-cli@latest build --profile development --platform android` (compte Expo, APK à installer). Dans un development build Android, la carte demande une clé Google Maps (`android.config.googleMaps.apiKey` dans `app.json`).

Mode démo : n'importe quel numéro, puis n'importe quel code à 6 chiffres. Le code de la boîte #Ensemble est `ENSEMBLE-2026`.

| Variable | Rôle |
|---|---|
| `EXPO_PUBLIC_API_MODE` | `mock` (défaut) ou `http` |
| `EXPO_PUBLIC_API_URL` | URL du backend, sans `/api/v1` |
| `EXPO_PUBLIC_PHONE_HASH_SALT` | Sel du hash des numéros ; doit être identique côté backend |

## Commandes

```bash
npm run lint        # eslint (eslint-config-expo)
npm run typecheck   # tsc --noEmit
npm test            # Jest + React Native Testing Library
npx expo export     # bundle iOS / Android / web
```

## Organisation

```
src/app/            routes Expo Router (un fichier = un écran)
  index, login, verify          intro puis connexion OTP (L1)
  (tabs)/(home)/                Accueil : liste, notifications, invitation, détail + matching,
                                nouveau hangout, choix des invité·es, SMS (L3), improvisé (L4)
  (tabs)/discover, reservations, chat, profile
  chat/[id], ensemble/[id]      sans barre d'onglets, comme dans les maquettes
  i/[token]                     lien universel d'invitation (L3)
src/api/            types (§5), interface (§6), client HTTP (JWT + rotation), mock
src/lib/            matching (§7, portage TS), téléphone E.164, hash, géo
src/design-system/  thèmes, Text, createStyles
src/i18n/           chaînes françaises + formats de dates
src/features/       composants et hooks par domaine
__tests__/          matching (tests §7.3 portés), contraste AA, règles de l'API mock, parcours UI
```

## Correspondance avec le cahier des charges

| Lot | Côté front |
|---|---|
| L1 | Connexion OTP, tokens en SecureStore, rotation du refresh token au premier 401. Les contacts sont hashés sur le téléphone (SHA-256 salé, E.164) avant `/contacts/match`. Export et suppression du compte (RGPD). |
| L2 | Création (fenêtre, durée, invité·es, plafond RM-02), réponse, matching avec au plus 5 créneaux (RM-01) et repli N-1 (RM-03), confirmation par le créateur. |
| L3 | `POST /hangouts/{id}/invites`, puis partage natif du message pré-rédigé (§9). Liens `https://intentional.app/i/{token}` réclamés après connexion. |
| L4 | Localisation « pendant l'utilisation », partage de 15 min à 4 h. Position envoyée toutes les 15 s ou après 50 m par WebSocket. Distance arrondie côté serveur. Arrêt à l'expiration. |
| L5 | Bannière in-app pour les invitations. **Push FCM/APNs pas encore branché** (il faut les identifiants Firebase). |
| L6 | Déblocage #Ensemble par code de la boîte physique (`/purchases/verify`). **Achat intégré pas encore branché.** |
| L7 | Découvrir (`GET /events`, rejoindre). |

## Écarts et points à trancher

- **Contrastes** : l'orange des maquettes (`#E8421E`) ne passe pas AA sur fond clair (4,0:1). Le texte et les boutons utilisent `#CB3616`, et `#E8421E` reste réservé au décor. Les gris `#B5B5B5`/`#C8C8C8` sont devenus `#6B6B6B`, et les popovers gris clair sont passés en gris foncé.
- **Hors API v1** : Chat et Réservations tournent sur le mock uniquement. Le client HTTP renvoie une erreur 501 pour ces routes.
- **Champs PROPOSÉS** (utilisés par les maquettes, absents du schéma §5, marqués dans `src/api/types.ts`) : `friendships.circle`, `users.avatar_url`, `hangouts.category`, `hangouts.description`, `hangouts.image_url`, `events.is_paid`, `events.is_public`, et l'aperçu de matching pendant la saisie (`previewMatching`).
- **Tokens d'invitation** : le cahier demande au moins 128 bits ; le mock en produit 130.
- **Android** : `react-native-maps` demande une clé Google Maps (`android.config.googleMaps.apiKey` dans `app.json`).
- **Police display** : le cahier en évoque une, mais les maquettes n'utilisent que Montserrat.
