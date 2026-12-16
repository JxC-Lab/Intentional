# Intentional — application mobile

Front-end de l'app Intentional (lot MVP du cahier des charges v1.1), réalisé à partir des maquettes Claude Design (`../../design/maquettes/Intentional App.dc.html`, design v2 décrit dans `../../design/HANDOFF-v2.md`).

- **Stack (§4)** : React Native + Expo SDK 57, TypeScript `strict`, Expo Router, TanStack Query, `react-native-maps`, Montserrat via `@expo-google-fonts`.
- **Design system** : `src/design-system/theme.ts`, avec les tokens Clair / Tamisé / Sombre. Chaque couple texte/fond est vérifié AA par un test.
- **Données** : un client typé qui suit le contrat de référence `../../packages/contract/openapi.yaml` (cahier des charges §6, préfixe `/api/v1`, plus les routes proposées par le design). Par défaut, l'app tourne sur une API simulée en mémoire. Le backend FastAPI (`../api`) implémente ce contrat : avec `EXPO_PUBLIC_API_MODE=http`, l'app fonctionne de bout en bout (voir `../api/README.md` pour lancer le serveur et ses données de démo).

## Démarrer

```bash
cd apps/mobile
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
  (tabs)/(home)/                Accueil (index), Mes hangouts (list), notifications, invitation,
                                détail + matching, nouveau hangout, choix des invité·es, SMS (L3),
                                improvisé (L4)
  (tabs)/profile/               Profil (index) et Mon agenda (agenda)
  (tabs)/discover, reservations, chat
  chat/[id], ensemble/[id]      sans barre d'onglets, comme dans les maquettes
  i/[token]                     lien universel d'invitation (L3)
src/api/            types (§5), interface (§6), client HTTP (JWT + rotation), mock
src/lib/            matching (§7, portage TS), agenda (créneaux libre/occupé), téléphone E.164, hash, géo
src/design-system/  thèmes, Text, createStyles
src/i18n/           chaînes françaises + formats de dates
src/components/     primitives v2 : Card, SectionLabel, CreamSegmented, StatusPill, CircleTag, Avatar,
                    ActionPair, DoneBar, PrimaryButton (block), Sheet
src/features/       composants et hooks par domaine (feed = cartes à image de l'Accueil et de Découvrir)
__tests__/          matching (tests §7.3 portés), agenda, contraste AA, règles de l'API mock, parcours UI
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

- **Design v2** : en-tête « intentional » commun, Accueil (À venir + invitations à image), Mes hangouts, Agenda. Le sélecteur crème utilise `segInactive #8A6459` (4,7:1 sur la crème) au lieu de `#C9A99F` (2,0:1) ; la valeur `#8C6A60` proposée par le handoff ne passait pas AA (4,38:1). Calendrier, heures et lieu de la création passent dans des feuilles modales.
- **Agenda (proposé)** : `GET /me/availability`, `PUT /me/availability`, `GET /friends/availability` (libre/occupé uniquement) et `POST /matching/preview`, fixés dans le contrat. Le client HTTP les appelle et le backend les sert ; en mode mock, l'app suit des disponibilités hebdomadaires lisibles (`src/api/mock/seed.ts`).
- **Annuler une réponse** : l'Accueil propose « Annuler » après « Indisponible » et envoie `maybe`, faute de route dédiée en v1.
- **Contrastes** : l'orange des maquettes (`#E8421E`) ne passe pas AA sur fond clair (4,0:1). Le texte et les boutons utilisent `#CB3616`, et `#E8421E` reste réservé au décor. Les gris `#B5B5B5`/`#C8C8C8` sont devenus `#6B6B6B`, et les popovers gris clair sont passés en gris foncé.
- **Hors API v1** : Chat et Réservations tournent sur le mock uniquement. Le client HTTP renvoie une erreur 501 pour ces routes.
- **Champs PROPOSÉS** (utilisés par les maquettes, absents du schéma §5, marqués dans `src/api/types.ts`) : `friendships.circle`, `users.avatar_url`, `hangouts.category`, `hangouts.description`, `hangouts.image_url`, `events.is_paid`, `events.is_public`, et l'aperçu de matching pendant la saisie (`previewMatching`).
- **Tokens d'invitation** : le cahier demande au moins 128 bits ; le mock en produit 130.
- **Android** : `react-native-maps` demande une clé Google Maps (`android.config.googleMaps.apiKey` dans `app.json`).
- **Police display** : le cahier en évoque une, mais les maquettes n'utilisent que Montserrat.
