# Alignement du backend sur le contrat

> **Décision du 3 décembre 2026 : le backend s'aligne sur le front.** Le contrat de référence est
> [`openapi.yaml`](./openapi.yaml) : routes du cahier des charges v1.1 (§6, préfixe `/api/v1`) et routes
> proposées par le design v2 (`x-status: proposed`). Le front l'appelle déjà tel quel ; il reste sur
> son API simulée (`EXPO_PUBLIC_API_MODE=mock`) jusqu'à ce que le backend expose les lots L1 et L2.
>
> Avancement route par route : `python packages/contract/scripts/compare.py` (aussi affiché dans le
> résumé de la CI `contract`).

## Plan pour `apps/api`

Chaque lot est une PR indépendante, testée, avec sa migration Alembic et `openapi.backend.json`
régénéré. L'ordre suit les dépendances : rien ne fonctionne côté front tant que A et B ne sont pas livrés.

### Lot A — socle du contrat
- [ ] Monter toutes les routes sous `/api/v1` (un `APIRouter(prefix="/api/v1")`). `/health` reste à la racine.
- [ ] Enveloppe d'erreur `{"error": {"code", "message"}}` : gestionnaires pour `HTTPException` et pour les erreurs de validation (422), codes stables en `snake_case` (`hangout_not_found`, `too_many_invitees`…).
- [ ] Table `users` selon le cahier §5 : `display_name`, `phone_e164`, `phone_hash`, `city`, `theme`, `is_private`, `ensemble_unlocked`, `deleted_at`, plus `avatar_url` (proposé). Migration depuis `name` / `phone`.

### Lot B — connexion par SMS (L1)
- [ ] `POST /auth/otp/request` et `POST /auth/otp/verify` (Twilio Verify en production ; en local et en test, un code fixe journalisé). Le premier `verify` crée le compte.
- [ ] Jetons : access JWT 15 min + refresh opaque 30 j **stocké hashé**, rotation à chaque `POST /auth/refresh`, révocation par `POST /auth/logout`.
- [ ] Rate limiting de l'OTP (numéro, IP, préfixe pays).
- [ ] Retirer `/register` et `/login` (mot de passe) une fois l'OTP en place : le front ne les utilise pas.

### Lot C — profil et RGPD (L1)
- [ ] `GET` / `PATCH` / `DELETE /users/me` (suppression logique, purge sous 30 jours), `GET /users/me/export`.

### Lot D — ami·es et contacts (L1)
- [ ] Table `friendships` avec la colonne `circle` (`intime`, `proche`, `large`, proposée) et `note`.
- [ ] `GET /friends`, `POST /friends/requests`, `PATCH /friends/requests/{id}`.
- [ ] `POST /contacts/match` : comparaison de hashes SHA-256 salés, hashes reçus jamais conservés, rate limité.

### Lot E — hangouts selon le contrat (L2)
- [ ] Schéma `Hangout` du contrat : `kind`, `category`, `duration_min`, `search_from` / `search_to`, `confirmed_start` / `confirmed_end`, `place_geo`, `video_url`, `description`, `image_url`, statut `done`. Participant·es : statuts `invited` / `accepted` / `declined` / `maybe`, `invite_label`.
- [ ] `POST /hangouts` avec `invitee_ids` (plus de numéros en clair), plafond RM-02 ; `GET /hangouts?status=upcoming` ; `GET` / `PATCH` / `DELETE /hangouts/{id}` (404 hors participant·es).
- [ ] `PUT /hangouts/{id}/availabilities` (remplace), `GET /hangouts/{id}/matching` (5 créneaux max RM-01, repli RM-03 avec `complete: false`), `POST /hangouts/{id}/confirm`, `POST /hangouts/{id}/respond` avec `{"status"}`.
- [ ] Le calcul `direction` / `my_status` du backend actuel peut disparaître de la réponse : le front le déduit de `creator` et `participants`.

### Lot F — Agenda (routes proposées)
- [ ] Disponibilités générales (`availabilities.hangout_id IS NULL`, déjà prévu au §5) : `GET` / `PUT /me/availability`.
- [ ] `GET /friends/availability` : intervalles libres seulement, ami·es accepté·es seulement.
- [ ] `POST /matching/preview` : matching sur les disponibilités générales des invité·es.

### Lots suivants
- [ ] **L3** invitations : `POST /hangouts/{id}/invites`, page `/i/{token}`, `POST /i/{token}/respond`, `POST /invites/claim`.
- [ ] **L4** improvisé : `POST` / `DELETE /location/shares`, WebSocket `/api/v1/ws/location` (Redis, TTL, aucun historique).
- [ ] **L5** `POST /devices` · **L6** `POST /purchases/verify` · **L7** `GET /events`, `POST /events/{id}/join`.

Le chat n'est pas dans le contrat : il reste simulé côté front tant qu'il n'est pas spécifié.

## Écarts relevés au moment de la décision

Relevé du 3 décembre 2026 sur `apps/api` version 0.2.0 : ce qui doit changer côté backend.

### Conventions générales

| Sujet | Front (cahier des charges) | Backend actuel |
|---|---|---|
| Préfixe | `/api/v1` | aucun (`/hangouts/`, `/login`…) |
| Authentification | OTP par SMS : `POST /auth/otp/request`, `POST /auth/otp/verify` | mot de passe : `POST /register`, `POST /login` |
| Jetons | `access_token` 15 min + `refresh_token` avec rotation (`POST /auth/refresh`, `POST /auth/logout`) | `access_token` seul, pas de refresh |
| Erreurs | `{"error": {"code", "message"}}` | format FastAPI `{"detail": …}` |
| Identifiant de l'utilisateur | `id`, `display_name`, `avatar_url`, `phone_e164` | `id`, `name`, `phone` |
| Invité·es | par identifiant (`invitee_ids`), après `POST /contacts/match` sur des numéros hachés | par numéro en clair (`invitee_phones`) |

### Routes

| Besoin (écran) | Front attend | Backend expose | Écart |
|---|---|---|---|
| Connexion | `POST /auth/otp/request`, `POST /auth/otp/verify` | `POST /register`, `POST /login` | modèle d'auth différent |
| Rafraîchir / se déconnecter | `POST /auth/refresh`, `POST /auth/logout` | — | absent |
| Mon profil | `GET /users/me`, `PATCH /users/me` | `GET /me` | chemin, champs (`theme`, `city`, `is_private`, `ensemble_unlocked`), pas de PATCH |
| RGPD | `GET /users/me/export`, `DELETE /users/me` | — | absent |
| Contacts | `POST /contacts/match` (hash SHA-256 salé) | — | absent |
| Ami·es et cercles | `GET /friends` (`circle`, `note`) | — | absent |
| Mes hangouts | `GET /hangouts?status=upcoming` | `GET /hangouts/?direction=&status=` | filtres différents ; le backend calcule `direction`, `my_status`, `invitees_status` |
| Détail | `GET /hangouts/{id}` | `GET /hangouts/{id}` | forme de la réponse (voir plus bas) |
| Créer | `POST /hangouts` (`duration_min`, `search_from`, `search_to`, `invitee_ids`) | `POST /hangouts/` (`start_at`, `end_at`, `invitee_phones`, `mode`, `place_kind`) | champs différents |
| Annuler | `DELETE /hangouts/{id}` | `POST /hangouts/{id}/cancel` | verbe et chemin |
| Répondre | `POST /hangouts/{id}/respond` `{"status"}` | `POST /hangouts/{id}/respond` `{"response"}` | nom du champ ; `maybe` absent du backend |
| Mes disponibilités pour un hangout | `PUT /hangouts/{id}/availabilities` `{"slots"}` | `POST /hangouts/{id}/availabilities` | verbe ; le PUT remplace, le POST ajoute |
| Matching | `GET /hangouts/{id}/matching` | `POST /hangouts/{id}/match?duration_minutes=` | verbe, chemin ; le backend ne renvoie pas `complete` (repli RM-03) |
| Confirmer un créneau | `POST /hangouts/{id}/confirm` | — | absent |
| Ajouter un·e invité·e | via `POST /hangouts/{id}/invites` (lien) | `POST /hangouts/{id}/participants` `{"phone"}` | logique différente |
| Invitation par lien (L3) | `POST /hangouts/{id}/invites`, `POST /invites/claim` | — | absent |
| Improvisé (L4) | `POST /location/shares`, `DELETE /location/shares/{id}`, `WSS /ws/location` | — | absent |
| Notifications push (L5) | `POST /devices` | — | absent |
| #Ensemble (L6) | `POST /purchases/verify` | — | absent |
| Évènements (L7) | `GET /events`, `POST /events/{id}/join` | — | absent |
| Santé | — | `GET /health` | utile au déploiement, pas utilisé par le front |

#### Champs d'un hangout

| Front (`apps/mobile/src/api/types.ts`) | Backend (`HangoutOut`) |
|---|---|
| `creator: {id, display_name, avatar_url}` | `creator: {id, name}` |
| `category` | `hangout_type` |
| `kind` (`in_person`, `video`, `spontaneous`) | `mode` (`planned`, `spontaneous`) |
| `status` : `draft`, `pending`, `confirmed`, `cancelled`, `done` | `status` : `pending`, `confirmed`, `cancelled` |
| `duration_min`, `search_from`, `search_to` | `start_at`, `end_at` |
| `confirmed_start`, `confirmed_end` | — |
| `place_geo`, `video_url` | `place_kind` |
| `participants[].status` : `invited`, `accepted`, `declined`, `maybe` | `participants[].status` : `pending`, `accepted`, `declined` |
| — | `message`, `direction`, `my_status`, `invitees_status`, `not_registered` |

