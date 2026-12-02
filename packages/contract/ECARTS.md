# Écarts entre le front et le backend

> **Statut : à trancher.** Le front (`apps/mobile`) suit le cahier des charges v1.1 (§5 et §6, préfixe `/api/v1`). Le backend (`apps/api`) expose une autre API, décrite dans [`openapi.backend.json`](./openapi.backend.json). Tant que l'équipe n'a pas choisi la référence, le front tourne sur son API simulée (`EXPO_PUBLIC_API_MODE=mock`) et aucun des deux côtés n'est modifié pour suivre l'autre.
>
> Pour trancher : soit le backend adopte les routes du cahier, soit on réécrit `apps/mobile/src/api/http.ts` sur les routes du backend. Les deux options sont détaillées en bas de page.

Relevé du 3 décembre 2026, sur `apps/mobile/src/api/http.ts` et `apps/api/app` (version 0.2.0).

## Conventions générales

| Sujet | Front (cahier des charges) | Backend actuel |
|---|---|---|
| Préfixe | `/api/v1` | aucun (`/hangouts/`, `/login`…) |
| Authentification | OTP par SMS : `POST /auth/otp/request`, `POST /auth/otp/verify` | mot de passe : `POST /register`, `POST /login` |
| Jetons | `access_token` 15 min + `refresh_token` avec rotation (`POST /auth/refresh`, `POST /auth/logout`) | `access_token` seul, pas de refresh |
| Erreurs | `{"error": {"code", "message"}}` | format FastAPI `{"detail": …}` |
| Identifiant de l'utilisateur | `id`, `display_name`, `avatar_url`, `phone_e164` | `id`, `name`, `phone` |
| Invité·es | par identifiant (`invitee_ids`), après `POST /contacts/match` sur des numéros hachés | par numéro en clair (`invitee_phones`) |

## Routes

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

### Champs d'un hangout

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

## Routes proposées par le design v2, absentes des deux côtés

Utilisées par l'écran **Agenda** (`design/HANDOFF-v2.md` §5.9). Le mock les implémente ; le client HTTP renvoie 501.

| Route | Corps / réponse | Règle |
|---|---|---|
| `GET /me/availability?from&to` | `Availability[]` (`slot_start`, `slot_end`) | mes intervalles libres sur la période |
| `PUT /me/availability` | `{ from, to, slots: Availability[] }` | remplace la semaine entière |
| `GET /friends/availability?ids=a,b&from&to` | `Record<UUID, Availability[]>` | **libre / occupé uniquement**, jamais le détail ; uniquement pour des ami·es |

Le design v2 propose aussi d'annuler une réponse (« Indisponible · Annuler »). Le front envoie `maybe` en attendant une route dédiée.

## Pour trancher

**Option A — le backend suit le cahier des charges.** Le front est déjà écrit pour ce contrat et ses tests le couvrent. Côté backend, il faut ajouter le préfixe `/api/v1`, l'auth OTP + refresh, l'enveloppe d'erreur, `GET /friends`, `/contacts/match`, renommer quelques routes et champs, puis livrer les lots L3 à L7. C'est le plus gros chantier côté `apps/api`.

**Option B — le front suit le backend actuel.** On réécrit `apps/mobile/src/api/http.ts` et une partie de `types.ts`, on remplace l'écran OTP par un mot de passe, et on garde le mock pour tout ce que le backend n'a pas encore (ami·es, évènements, chat, agenda…). C'est plus rapide, mais ça s'écarte du cahier des charges (auth SMS, numéros hachés côté client).

Dans les deux cas, une fois la décision prise : le contrat retenu devient `packages/contract/openapi.yaml`, les types TypeScript du front en sont générés, et la CI vérifie que le backend le respecte (voir `README.md`).
