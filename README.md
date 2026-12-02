# Intentional

Application pour organiser des hangouts intentionnels entre ami·es.

Ce dépôt est un **monorepo** : le front et le backend vivent côte à côte mais restent indépendants. Chacun a ses dépendances, ses tests, sa CI et son déploiement. Ils ne se parlent qu'à travers le contrat d'API de `packages/contract`.

```
apps/
  mobile/      Front : React Native + Expo (iOS, Android, web)        → apps/mobile/README.md
  api/         Backend : FastAPI + PostgreSQL + Alembic                → apps/api/README.md
packages/
  contract/    Contrat d'API entre les deux : spec OpenAPI + écarts    → packages/contract/README.md
design/
  maquettes/   Prototype Claude Design (Intentional App.dc.html), images, captures Figma, pitch
  HANDOFF-v2.md  Spécification du design v2 (nouveau design system + Agenda)
  chats/       Échanges avec l'assistant de design
.github/       CI par app, CODEOWNERS, modèles de PR et d'issues
```

## Démarrer

| Je travaille sur… | Commandes |
|---|---|
| le front | `cd apps/mobile && npm install && npx expo start` (API simulée par défaut, aucun backend requis) |
| le backend | `cd apps/api && pip install -r requirements-dev.txt && docker compose up -d db && alembic upgrade head && uvicorn app.main:app --reload` |
| les deux ensemble | backend comme ci-dessus, puis dans `apps/mobile/.env.local` : `EXPO_PUBLIC_API_MODE=http` et `EXPO_PUBLIC_API_URL=http://<ip-de-ta-machine>:8000` |

> Le front et le backend ne parlent pas encore la même API : le mode `http` ne fonctionnera qu'une fois les écarts de `packages/contract/ECARTS.md` résolus.

## Qui fait quoi

| Dossier | Relecture | CI |
|---|---|---|
| `apps/mobile`, `design` | front | `.github/workflows/mobile.yml` (lint, typecheck, Jest) |
| `apps/api` | backend | `.github/workflows/api.yml` (pytest) |
| `packages/contract` | front **et** backend | `.github/workflows/contract.yml` (spec OpenAPI à jour) |

Les relecteurs sont attribués automatiquement par `.github/CODEOWNERS`. Les règles de travail (branches, PR, contrat) sont dans [CONTRIBUTING.md](./CONTRIBUTING.md).

## Déploiement

- **Backend** : Docker (`apps/api/Dockerfile`), sur Render avec **`apps/api` comme dossier racine**. Les migrations sont lancées au démarrage du conteneur.
- **Front** : EAS Build / EAS Update depuis `apps/mobile`.
