# Intentional — Backend

API de l'app **Intentional** (organiser des hangouts intentionnels entre ami·es).
Elle implémente le contrat [`packages/contract/openapi.yaml`](../../packages/contract/openapi.yaml) : routes du cahier des charges v1.1 sous `/api/v1`, plus les routes proposées par le design v2 (Agenda).

> Ce dossier vient de `ThierryMa237/intentional-backend`, importé avec son historique, puis aligné sur le contrat le 3 décembre 2026. Sur Render, le **Root Directory** du service doit pointer sur `apps/api`.

- **Prod** : https://intentional-backend-1.onrender.com — documentation interactive sur [`/docs`](https://intentional-backend-1.onrender.com/docs)
- Stack : FastAPI · SQLAlchemy 2 · PostgreSQL · Alembic · PyJWT

> L'offre gratuite de Render met le service en veille après 15 min sans requête : le premier appel peut prendre 30 à 60 s.

## Lancer en local

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                       # puis renseigner SECRET_KEY
docker compose up -d db                    # PostgreSQL local
alembic upgrade head                       # crée / met à jour les tables
python scripts/seed_dev.py +33612345678    # ami·es, dispos, invitations et évènements de démo
uvicorn app.main:app --reload              # http://localhost:8000/docs
pytest                                     # tests (SQLite en mémoire, pas besoin de Postgres)
```

Avec `OTP_DEV_CODE=123456` (déjà dans `.env.example`), n'importe quel numéro se connecte avec ce code. Pour brancher l'app : dans `apps/mobile/.env.local`, `EXPO_PUBLIC_API_MODE=http` et `EXPO_PUBLIC_API_URL=http://<ip-de-ta-machine>:8000`, puis se connecter avec le numéro passé à `seed_dev.py`.

## Organisation

```
app/
  main.py          montage des routes sous /api/v1, CORS, erreurs
  config.py        variables d'environnement (voir .env.example)
  errors.py        ApiError et format {"error": {"code", "message"}}
  models.py        tables du §5 (SQLite et PostgreSQL)
  schemas.py       corps de requête et de réponse du contrat
  serialize.py     lignes → schémas
  security.py      JWT, refresh tokens hashés avec rotation, hash des numéros
  deps.py          utilisateur·rice courant·e
  rate_limit.py    limitation de débit en mémoire
  matching.py      algorithme du §7 (RM-01, RM-03), identique au portage TypeScript du front
  routers/         auth · users · friends (+ contacts) · hangouts · agenda · invites · location · misc
  services/        otp (console / Twilio Verify) · push (Expo) · location (relais WebSocket) · friends
migrations/        Alembic (0003 = alignement sur le contrat, conserve les données)
scripts/           export_openapi.py · seed_dev.py · purge_deleted.py
tests/             un fichier par lot + test_contract.py (réponses validées contre openapi.yaml)
```

## Règles métier

| Règle | Où |
|---|---|
| Connexion par code SMS ; le premier `verify` crée le compte | `routers/auth.py` |
| Access token 15 min, refresh token 30 j **stocké hashé**, rotation à chaque usage ; réutiliser un jeton révoqué coupe toute la session | `security.py` |
| Rate limiting : OTP (numéro, IP, préfixe pays), contacts, création de hangouts, invitations, page publique | `rate_limit.py` |
| On n'invite, ne partage sa position et ne voit les dispos que de ses ami·es accepté·es | `services/friends.py` |
| Un hangout n'est visible que par ses participant·es ; sinon 404 (pas de fuite d'existence) | `routers/hangouts.py` |
| 15 invité·es au plus (RM-02) ; seule la personne qui crée modifie, confirme, invite par lien ou annule | `routers/hangouts.py` |
| Matching : dispos du hangout, sinon dispos générales de l'Agenda ; 5 propositions au plus (RM-01) ; repli N-1 (RM-03) avec `complete: false` | `routers/hangouts.py`, `matching.py` |
| `maybe` après un refus annule la réponse | `routers/hangouts.py` |
| Liens d'invitation de 192 bits, 14 jours, usage unique | `routers/invites.py` |
| Positions jamais écrites en base, oubliées à l'arrêt du partage ; distance arrondie à 100 m | `services/location.py` |
| Suppression du compte : immédiate pour l'app, purge définitive à 30 jours | `routers/users.py`, `scripts/purge_deleted.py` |

## Ce qui reste à brancher

- **Twilio Verify** : prêt (`OTP_PROVIDER=twilio` + identifiants), non testé contre le vrai service.
- **Push** : envoi via l'API Expo Push (`PUSH_PROVIDER=expo`). L'app n'enregistre pas encore son jeton (`POST /devices`).
- **Reçus App Store / Google Play** : `store_receipt` répond 501 tant que la vérification serveur n'est pas configurée. Les codes de la version physique fonctionnent (`ENSEMBLE_CODES`).
- **Plusieurs instances** : le rate limiting et le relais des positions sont en mémoire. Pour monter en charge, les passer sur Redis (clés prévues au §5).
- **Événements** : pas de route de création dans le contrat ; ils s'ajoutent en base (ou via `seed_dev.py` en local).
- **Purge** : planifier `python scripts/purge_deleted.py` une fois par jour (cron du PaaS).

## Modifier l'API ou la base

1. Mettre à jour le contrat `packages/contract/openapi.yaml` si une route ou un champ change.
2. Modifier le code et les tests ; `tests/test_contract.py` vérifie les réponses contre le contrat.
3. `python scripts/export_openapi.py` et commiter `packages/contract/openapi.backend.json`.
4. Si `app/models.py` change : `alembic revision --autogenerate -m "…"`, relire le fichier dans `migrations/versions/`, puis `alembic upgrade head`. La CI vérifie sur PostgreSQL que les migrations correspondent aux modèles (`alembic check`).

En prod, `alembic upgrade head` est lancé automatiquement au démarrage du conteneur. **Avant de déployer la migration 0003, faire une sauvegarde de la base** : elle n'a pas de retour arrière automatique.
