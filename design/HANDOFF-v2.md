# Handoff: Intentional — nouveau design system + Agenda → `mobile/` (Expo)

> Depuis le passage en monorepo, `mobile/` se trouve dans `apps/mobile/` et le prototype dans `design/maquettes/`. Ce handoff est implémenté par la PR « Design v2 ».

Cible : branche `feat/mobile-expo`, dossier `mobile/` (Expo SDK 57, Expo Router, TypeScript strict, TanStack Query, thèmes Clair/Tamisé/Sombre, i18n FR).
Référence visuelle : `Intentional App.dc.html` (dans ce dossier) : prototype HTML, **pas du code à copier**. Il faut reproduire ces écrans avec les patterns déjà en place dans `mobile/` (`Txt`, `createStyles`, `useTheme`, `Tap`, `Photo`, hooks `@/api/hooks`, chaînes `strings`).

L'app `mobile/` implémente aujourd'hui **l'ancien design** (en-tête « Mes hangout / Mes évènements », listes à filet, pastilles orange, popovers gris). Ce handoff décrit la migration vers le nouveau style et l'ajout de l'écran **Agenda**.

## 0. Règles à respecter (déjà dans le repo, ne pas casser)
- Lire `mobile/AGENTS.md` : `npx expo install`, lint + `tsc --noEmit` + `npm test` avant de conclure.
- **Accessibilité AA conservée** : le prototype utilise `#E8421E` pour le texte, mais le repo le remplace par `accent #CB3616` (et garde `brand #E8421E` pour le décor). **Garder ce choix.** Même règle pour les gris : `#B5B5B5`/`#8A8583` du prototype → `textMuted`. Toute nouvelle paire texte/fond doit être ajoutée à `__tests__/theme.contrast.test.ts`.
- Les nouveaux tokens reçoivent une valeur dans les **3 palettes** (light / dim / dark).
- Toutes les chaînes vont dans `src/i18n/fr.ts`.
- Cibles tactiles ≥ `layout.minTouch` (44) : cellules d'agenda, pastilles de filtre et flèches de semaine via `hitSlop` ou padding.

## 1. Tokens — `src/design-system/theme.ts`
À ajouter à `Palette` (valeurs light ; dim/dark à dériver comme les existants) :

| Token | Light | Usage |
|---|---|---|
| `cardBorder` | `#EDEAE7` | bordure 1px des cartes, bas de l'en-tête |
| `subtle` | `#F1EFEC` | boutons secondaires (« ✕ Décliner »), pastille Refusé/Occupé·e |
| `segInactive` | `#8C6A60` | libellé inactif du sélecteur crème. Le prototype utilise `#C9A99F`, qui échoue AA sur `cream`. **Vérifier ≥4.5:1 sur `#FDF3DC`** et ajuster si besoin. |
| `pageBg` (web uniquement) | `#E9E6E3` | fond autour du cadre téléphone sur desktop, optionnel |

Existants réutilisés : `cream #FDF3DC`, `surface #FFF`, `bg #F4F4F4`, `surfaceInset #F4F4F4`, `text #111`, `textSecondary #3A3533`, `textMuted #6B6B6B`, `accent`, `onAccent`, `brand`.
`divider` (`#F0C9BE`, filet orangé de l'ancien design) : remplacer son usage dans les listes par `surfaceInset` (#F4F4F4) pour les séparateurs de lignes dans une carte.

Rayons : ajouter `card: 18` et `cell: 8` à `radius` (existants : `md 14`, `lg 22`, `xl 26`, `pill`).
Ombres (iOS `shadow*` / Android `elevation`) :
- segment actif : opacity .08, radius 4, offset (0,1), elevation 1 ;
- barre d'onglets : inchangée.

## 2. Nouveaux composants — `src/components/ui.tsx`
Tous sont stylés via `createStyles`, sans valeur en dur hors tokens.

- **`Card`** : `surface`, `borderWidth 1`, `cardBorder`, `borderRadius 18`, `overflow hidden`. Props `padding?` (défaut 12), `onPress?` (utilise `Tap` si défini).
- **`SectionLabel`** : ligne `space-between`, `marginBottom 10`, `paddingHorizontal 2`. À gauche : `Txt size 12 weight 700 color textMuted`, `letterSpacing 0.72`, texte en MAJUSCULES (« À VENIR · 4 »). À droite, `action?: { label, onPress }` : `Txt 12/600 accent` (« Voir tout › »).
- **`CreamSegmented<T>`** : remplace l'usage de `Segmented` partout, **sauf** Planifié/Improvisé qui adopte aussi ce style. Conteneur centré (`alignSelf: 'center'`) : `cream`, `borderRadius 24`, `padding 5`, `gap 2`. Option : `paddingVertical 9`, `paddingHorizontal 20–26`, `borderRadius 20`, `Txt 14/700`.
  - Active : `surface` + ombre segment, texte `accent`.
  - Inactive : transparente, texte `segInactive`.
  - Garder `accessibilityRole tablist/tab`.
- **`StatusPill`** : `Txt 11/700`, `borderRadius 10`, `paddingVertical 3`, `paddingHorizontal 10`.
  - `accepted` : `accent` / `onAccent` ;
  - `pending` : `cream` / `accent` ;
  - `declined` : `subtle` / `textMuted`.
  - Brancher sur `rowStatus()` de `features/hangouts/model.ts` (remplace `StatusMark`).
- **`CircleTag`** : `Txt 10/700 accent` sur `cream`, `borderRadius 10`, `paddingHorizontal 8`, `paddingVertical 2`. Libellés Intime / Proche / Large.
- **`Avatar`** : `Photo` circulaire, taille en prop (22 / 26 / 32 / 34 / 38 / 44 / 48 / 64), `ring?` (anneau 2–3px `cream`). Remplace `MiniAvatar` et `FriendAvatar`, qui utilisent des carrés avec point orange et disparaissent du design.
- **`PrimaryButton`** : ajouter la variante `block`. Pleine largeur, `borderRadius 16`, `paddingVertical 14`, `paddingHorizontal 18`, `Txt 15/600`, **libellé aligné à gauche** avec « › » à droite (`justifyContent: 'space-between'`). La variante centrée actuelle (pill 28) reste pour les formulaires.
- **`ActionPair`** : 2 boutons `flex 1`, `gap 8`, `borderRadius 14`, `padding 11`, `Txt 14/600`. Secondaire : `subtle` / `textMuted`. Primaire : `accent` / `onAccent`. Libellés « ✕ Décliner » / « ✓ Accepter ».
- **`DoneBar`** : remplace `ActionPair` une fois la réponse donnée. Fond `cream`, `borderRadius 14`, `paddingVertical 10`, `paddingHorizontal 14`. Libellé `Txt 13/700 accent` et lien `Txt 12/600 accent` (« Accepté ✓ · Voir le détail › » ou « Indisponible · Annuler »).
- **`FeedRow`** : à réécrire en carte. `Card padding 12`, rangée `gap 12` :
  - vignette 72×72, `radius 12` ;
  - `Avatar 22` + nom `13/700 text` + `CircleTag` ;
  - texte `12.5/500 textSecondary` ;
  - `MetaLine` (icônes 12, `accent`, texte `11/500 textMuted`, `gap 14`) ;
  - pied de carte.
- **`BackButton`** : remplacer la pilule rouge « ‹ » par un chevron nu (`ChevronLeftIcon` 24, `accent`) dans `TopBar`. Garder la variante `inverted` pour #Ensemble uniquement.

Icônes à ajouter dans `src/components/icons.tsx` (tracé 2, style Lucide) : `CalendarIcon`, `ChevronLeftIcon`, `UsersIcon`, et `ClockIcon`/`PinIcon` en taille 12–13 si absentes.

## 3. En-tête — `src/features/nav/HomeHeader.tsx`
Remplacer le contenu actuel (« Mes hangout » souligné / « Mes évènements ») par :
- `TopBar` : `surface`, `borderBottomWidth 1`, `cardBorder`, `paddingHorizontal 20`, `alignItems center`. Hauteur inchangée (`insets.top + 61`).
- À gauche (largeur 40) : `PlusButton` (24, accent) → `/create`.
- Au centre (`flex 1`, centré) : logotype « intentional », `Txt 21/700 accent`, `letterSpacing -0.42` → `router.navigate('/')`.
- À droite, `gap 14` :
  - `CalendarIcon` 22 → `/agenda` (nouveau) ;
  - `BellButton` → `/notifications`. Le badge devient un **point** de 7px `accent`, bordure 1.5px `surface`, en haut à droite (le compteur est retiré du visuel mais garde son `accessibilityLabel`) ;
  - `Avatar 38 ring cream` de `useMe()` → `/profile`.
- `HomeHeader` s'affiche sur **Accueil, Mes hangouts, Notifications, Nouveau hangout, Choisir invité·e, SMS, Improvisé, Détail, Découvrir, Réservations, Chat, Profil, Agenda**. Conversation garde son propre en-tête ; #Ensemble et l'intro n'en ont pas.

## 4. Routes — `src/app/`
| Écran | Fichier | Action |
|---|---|---|
| Accueil (nouveau) | `(tabs)/(home)/index.tsx` | **Réécrire** : sélecteur + À venir + invitations (§5.1) |
| Mes hangouts | `(tabs)/(home)/list.tsx` | **Nouveau** : déplacer le contenu actuel de `index.tsx` puis le restyler (§5.3). Garder le param `dir=sent` après création. |
| Agenda | `(tabs)/profile/agenda.tsx`, ou `(tabs)/(home)/agenda.tsx` si le profil n'est pas une Stack | **Nouveau** (§5.9). Onglet actif : Profil. |
| Notifications | `(tabs)/(home)/notifications.tsx` | Restyler |
| Invitation | `(tabs)/(home)/invite/[id].tsx` | Reprendre la carte du flux (§5.1) en version détaillée |
| Détail | `(tabs)/(home)/hangout/[id].tsx` | Restyler (§5.5) |
| Nouveau hangout | `(tabs)/(home)/create.tsx` | Restyler (§5.4) + lire les params de l'Agenda |
| Choisir invité·e | `(tabs)/(home)/picker.tsx` | Restyler (§5.6) |
| Découvrir | `(tabs)/discover.tsx` | Restyler (§5.7) |
| Chat | `(tabs)/chat.tsx`, `chat/[id].tsx` | Restyler (§5.8) |
| Profil | `(tabs)/profile.tsx` | Restyler + bouton « Mon agenda » (§5.10) |

Si `profile.tsx` est un fichier simple, le transformer en dossier `profile/` avec `_layout.tsx` (Stack), `index.tsx` et `agenda.tsx`. L'onglet reste ainsi actif sur l'Agenda, et la re-tap de l'onglet ramène à `index`, déjà gérée par `TabBar`.

## 5. Écrans
Commun : `Body contentStyle={{ paddingTop: 22, paddingHorizontal: 18 }}`. Espacement entre sections : 22–24. Écart entre cartes : 10 pour les listes, 14 pour les cartes à image.

### 5.1 Accueil
1. `CreamSegmented` **Hangout / Évènements** (`marginBottom 22`).
2. *(Hangout seulement)* `SectionLabel` « À VENIR · n » + « Voir tout › » → `/list`.
   - Données : `useHangouts()` filtré, statut `confirmed`, ou ma participation `accepted` avec une date future. Tri par date croissante.
   - `ScrollView horizontal` : `showsHorizontalScrollIndicator={false}`, `snapToInterval={300}`, `decelerationRate="fast"`, `contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}`, `marginHorizontal: -18`, `marginBottom 24`.
   - Carte « à venir » : largeur **fixe 290**, `Card padding 12`, rangée `gap 12`, `alignItems center`.
     - Image 60×60, `radius 12`.
     - Colonne `flex 1`, `minWidth 0`, `gap 3` : titre `14/700 text` (`numberOfLines 1`) ; organisateur ou « Moi + n ami·es » `11/500 textMuted` ; `ClockIcon 12 accent` + date `11/600 accent` (`numberOfLines 1`).
     - Avatars 26 superposés (`marginLeft -8`, bordure 2 `surface`).
     - Tap → `/hangout/[id]`.
3. `SectionLabel` « INVITATIONS REÇUES · n » (n = `usePendingInvites().length`), ou « ÉVÈNEMENTS À LILLE · n » sur l'onglet Évènements. « Voir tout › » → `/list` ou `/discover`.
4. Cartes à image (`gap 14`) :
   - `Card padding 0` ; image 150px de haut, dégradé bas (`expo-linear-gradient` à installer via `npx expo install`, ou `View` semi-opaque) ;
   - étiquette catégorie en haut à gauche (12,12) : `cream` / `accent`, `11/700`, `radius 12` ;
   - titre `17/700` blanc et date `11/500` blanc à 92 %, en bas à gauche (14, 10) ;
   - corps `paddingTop 12`, `paddingHorizontal 16`, `paddingBottom 16`, `gap 9` :
     - organisateur (`Avatar 34`, nom `13/700`, cercle `10/500 accent`) ;
     - lieu (`PinIcon 13 accent`, `12/500 textMuted`) ;
     - participants (`UsersIcon`) ;
     - citation = `hangout.description` dans un bloc `surfaceInset`, `radius 14`, `paddingVertical 9`, `paddingHorizontal 14`, `12/500 textSecondary` ;
     - `ActionPair` → `useRespond()` avec `accepted` ou `declined`, puis `DoneBar`. « Annuler » renvoie `maybe`, ou une nouvelle route à trancher avec le backend.
   - Évènements : « Détails » / « Rejoindre » → `useJoinEvent()`, puis `DoneBar` « Inscrit·e ✓ ».
5. État vide (aucun hangout) : `EmptyState` existant, texte « Vous n'avez aucun Hangout prévu. Acceptez un Hangout d'un·e ami·e ou appuyez sur + pour en créer un. »

### 5.2 Notifications
`SectionLabel` « NOTIFICATIONS · n ». `FeedRow` en carte, avec `ActionPair` compacte (`radius 12`, `padding 8`, `12/600`) puis `StatusPill` une fois la réponse donnée.

### 5.3 Mes hangouts (`list.tsx`)
- `CreamSegmented` **Reçus / Envoyés**. Remplace le sélecteur texte + `SortIcon` actuel.
- `SectionLabel` « REÇUS · n » avec, à droite, 3 pastilles **Tous / Accepté / Refusé** : `11/700`, `radius 12`, `paddingVertical 4`, `paddingHorizontal 10`. Active : `accent` / `onAccent` ; inactive : `surface` / `textMuted`. Remplace le popover gris.
- `FeedRow` en carte ; pied de carte « Plus de détails › » (`12/600 accent`) + `StatusPill`.

### 5.4 Nouveau hangout (`create.tsx`)
*Pas encore restylé dans le prototype, qui en montre la structure mais pas le style final.* À aligner sur le nouveau système :
- `CreamSegmented` Planifié / Improvisé.
- Catégories en pastilles : active `accent` / `onAccent`, inactive `surface` + `cardBorder` / `textMuted`, `radius 12`.
- Champs en `Card` empilées (`gap 10`), libellés `textMuted`.
- Calendrier, heure et lieu en **feuille modale** (`Modal` avec `presentationStyle="pageSheet"` sur iOS, feuille du bas sur Android) à la place des popovers `popover`.
- Bandeau « Créneau commun trouvé » : `cream`, bordure 1.5 `accent`, `radius 18`.
- CTA `PrimaryButton block` « Créer hangout ».
- **Paramètres entrants depuis l'Agenda** : `useLocalSearchParams<{ start?: string; invitees?: string }>()`. `start` est un ISO, `invitees` une liste d'ids séparés par des virgules. Les injecter une seule fois dans `DraftProvider`, avec le même motif `seenParam` que la liste.

### 5.5 Détail hangout (`hangout/[id].tsx`)
*À restyler.*
- En-tête avec chevron retour, sans pilule rouge.
- Image 190px, titre blanc `22/700`.
- `Card` infos : lieu, date, participants avec icônes `accent` au lieu des puces « ● ».
- Carte matching : `cream`, bordure `accent`, `radius 18`, bande de 5 jours (`radius 8`, jour retenu en `accent`).
- Carte #Ensemble `inverse` : on la garde.
- « Écrire à … » : `Card` avec texte `accent`.

### 5.6 Choisir invité·e (`picker.tsx`)
- `Card padding 18/20` ; titre « Mon invité·e » `17/500 accent`.
- Lignes : `Avatar 34`, nom `16/600`, sous-titre `11/500 textMuted`, pastille cercle (`onAccent` sur `accent`), case ronde 22px (bordure 2 `accent`, pleine si sélectionnée).
- « Depuis ton répertoire » (`useDeviceContacts`) : avatar à initiales (`cream` / `accent`), « Pas encore sur Intentional », bouton contour « Inviter par SMS » → `/sms`.
- CTA « Valider ».

### 5.7 Découvrir
- Titre « Découvrez les évènements » `22/700` (`letterSpacing -0.44`) ; sous-titre « À Lille · cette semaine » `14/500 textMuted`.
- `SectionLabel` « ÉVÈNEMENTS PUBLICS · n » ; mêmes cartes à image que l'Accueil.

### 5.8 Chat / Conversation
- Liste : `CreamSegmented` Tous / Privé / Groupes ; `SectionLabel` « MESSAGES » ; lignes en `Card` (`Avatar 48`, nom `14/700`, heure `11/500 textMuted`, dernier message `12.5/500 textSecondary` sur une ligne, pastille non-lu 18px `accent`).
- État vide : carte squelette (3 lignes avatar 44 + barres `skeleton`) + « Vous n'avez pas encore de messages ».
- Conversation :
  - en-tête chevron + `Avatar 38` + nom `15/700` + cercle `11/500 accent` ;
  - bulles `maxWidth 75%`, `paddingVertical 10`, `paddingHorizontal 14`, `12.5/500`. Les miennes : `accent` / `onAccent`, rayons 18 18 4 18. Les reçues : `surface` / `text`, rayons 18 18 18 4 ;
  - barre de saisie `surface` avec bordure haute `cardBorder`, champ `surfaceInset` (`radius 18`, hauteur 36), bouton envoyer rond 36 `accent`.

### 5.9 Agenda (nouveau)
**Rôle** : saisir ses propres dispos et voir le recouvrement avec des ami·es, puis proposer un créneau.

Mise en page :
1. `CreamSegmented` **Mes dispos / Ami·es** (`marginBottom 18`).
2. *(Ami·es)* Rangée d'ami·es (`gap 14`, `ScrollView horizontal` s'il y en a plus de 6) :
   - `Avatar 44` + prénom `11/600` ;
   - sélectionné : anneau double (2px `bg` puis 2px `accent`), prénom `text` ;
   - non sélectionné : opacité .45, prénom `textMuted`.
   - Multi-sélection ; par défaut les 2 premier·es ami·es du cercle Intime.
3. `SectionLabel` « SEMAINE DU 6 JUIL. » avec, à droite, les flèches ‹ › (`accent`, cibles de 44).
   - **À câbler** : état `weekOffset`, ±7 jours ; le libellé suit le lundi affiché.
   - Semaine = lundi → dimanche, fuseau local (§7.4).
4. `Card padding 12/10`, grille (`flexDirection row`, 1 colonne de 44 + 7 colonnes `flex 1`, `gap 4`) :
   - en-tête : jour abrégé `9/600 textMuted` au-dessus du numéro `13/700 text` ;
   - 4 lignes **Matin · Midi · Aprèm · Soir** (`10/600 textMuted`) ;
   - cellules : hauteur 34, `radius 8`, texte `11/700`.
   - *Mes dispos* : tap = bascule. Dispo : `accent` + « ✓ » en `onAccent`. Pas dispo : `surfaceInset`.
   - *Ami·es* :
     - n = nombre d'ami·es sélectionné·es libres. n > 0 : fond `cream`, « n » en `accent`. n = 0 : `surfaceInset`, vide ;
     - **★** (`accent` / `onAccent`) quand **moi ET toutes les personnes sélectionnées** sont libres ;
     - tap = sélection de la cellule (contour intérieur 2px `text`) ; second tap = désélection.
5. Légende (`10/600 textMuted`, carrés de 12, `radius 3`, bordure 1 `#D9D6D4` ou `inactive`) :
   - Mes dispos : « Je suis dispo », « Pas dispo » ;
   - Ami·es : « ★ Tout le monde dispo », « Nb d'ami·es dispo », « Personne ».
6. *(Mes dispos)* Encart `cream`, `radius 14`, `padding 12/14`, `12/500 textSecondary` : « Touche un créneau pour te dire dispo. Tes ami·es verront uniquement libre / occupé, jamais le détail de ton agenda. »
7. *(Ami·es, cellule sélectionnée)* :
   - `SectionLabel` « SAM 11 JUIL. · SOIR » ;
   - `Card` avec une ligne par personne (Moi + ami·es) : `Avatar 32`, nom `14/700`, `StatusPill` « Dispo » (accepted) ou « Occupé·e » (declined) ;
   - `PrimaryButton block` « Proposer ce créneau › » → `router.push({ pathname: '/create', params: { start, invitees } })`. `invitees` = ami·es sélectionné·es **et** libres sur ce créneau.

**Plages horaires** (heure proposée à la création) :

| Créneau | Plage | Heure de début |
|---|---|---|
| Matin | 08:00–12:00 | 09:00 |
| Midi | 12:00–14:00 | 12:30 |
| Aprèm | 14:00–18:00 | 15:00 |
| Soir | 18:00–23:00 | 19:00 |

« Libre » = l'intervalle `Availability` de la personne couvre au moins 60 min du créneau. Utiliser `merge` et `intersect` de `src/lib/matching.ts`, ne pas réécrire la logique.

**Données — hors API v1, à proposer au backend** (les ajouter comme PROPOSED dans `types.ts` et le README mobile) :
- `GET  /me/availability?from&to` → `Availability[]`
- `PUT  /me/availability` body `{ from, to, slots: Availability[] }` (remplace la semaine)
- `GET  /friends/availability?ids=a,b&from&to` → `Record<UUID, Availability[]>` (**libre/occupé seulement**, jamais le détail)

Côté client :
- ajouter les méthodes à `IntentionalApi` ; `MockApi` les implémente, `HttpApi` renvoie 501 tant que le backend n'existe pas (même motif que Chat) ;
- compléter le seed : chaque ami·e a des dispos **différentes selon le créneau**. Le prototype utilise une formule déterministe, à remplacer par des données de seed lisibles ;
- hooks : `useMyAvailability(weekStart)`, `useSaveMyAvailability()` (mise à jour optimiste), `useFriendsAvailability(ids, weekStart)` ;
- clés de cache : `['availability','me',weekStart]` et `['availability','friends',ids.sort().join(','),weekStart]`.

État local de l'écran : `view: 'me' | 'friends'`, `weekOffset: number`, `selected: UUID[]`, `picked: { day: 0-6; slot: 0-3 } | null`. `picked` est remis à null au changement de semaine, de vue ou de sélection.

Tests à ajouter : `__tests__/agenda.test.ts` (calcul libre/occupé par créneau, ★ uniquement si moi + tous libres, paramètres transmis à `/create`) et une paire de contraste pour `segInactive` sur `cream`.

### 5.10 Profil
- `Card padding 16` : `Avatar 64 ring 3 cream`, nom `18/700`, `PinIcon` + « Lille · 12 ami·es » `12/500 textMuted`. Bouton contour « Mon agenda » (bordure 1.5 `accent`, `radius 12`, `paddingVertical 6`, `paddingHorizontal 10`, `11/700 accent`) → `/profile/agenda`.
- `CreamSegmented` Intime / Proche / Large ; `SectionLabel` « CERCLE INTIME · n ».
- `Card padding 4/14` avec des lignes : `Avatar 38`, nom `14/700`, `friend.note` `11/500 textMuted`, `CircleTag`, séparateur 1px `surfaceInset`.
- Les réglages existants (thème, confidentialité, RGPD, déconnexion) restent en dessous, dans des `Card`.

## 6. Inchangé
- Barre d'onglets (`TabBar.tsx`) : déjà conforme (pilule blanche, onglet actif `accent` / `onAccent`, `flex 1.2` pour Réservations).
- Intro, #Ensemble, SMS, Improvisé : structure inchangée. Seulement remplacer `BackButton` là où il y a un en-tête et passer les cartes en `Card`.
- `InviteBanner` : inchangé.

## 7. Ordre conseillé
1. Tokens + tests de contraste.
2. Composants de `ui.tsx`, `HomeHeader`.
3. `list.tsx` (déplacement) puis nouvel Accueil.
4. Notifications, Découvrir, Chat, Profil.
5. Agenda : types + mock + hooks, puis l'écran, puis les params de `/create`.
6. Création + Détail.
7. `npm run lint && npm run typecheck && npm test`.

## 8. Points ouverts
- Validation des routes d'API `availability` par le backend.
- `segInactive` : trouver une valeur qui garde l'aspect « crème rosé » et passe AA.
- Style final de Création et de Détail, à valider après implémentation.

## Fichiers
- `Intentional App.dc.html` + `support.js` + `img/` : prototype à ouvrir dans un navigateur. Le prop `mode="maquette"` affiche l'index des écrans. Logique : `screenVals()` pour l'ensemble des écrans, `agendaVals()` pour l'Agenda.
