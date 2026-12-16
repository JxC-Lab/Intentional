# Intentional

Application pour organiser des hangouts intentionnels entre ami·es.

Ce dépôt est un **monorepo** : le front et le backend vivent côte à côte mais restent indépendants. Chacun a ses dépendances, ses tests, sa CI et son déploiement. Ils ne se parlent qu'à travers le contrat d'API de `packages/contract`.

```
apps/
  mobile/      Front : React Native + Expo (iOS, Android, web)        → apps/mobile/README.md
  api/         Backend : FastAPI + PostgreSQL + Alembic                → apps/api/README.md
packages/
  contract/    Contrat d'API de référence (openapi.yaml) + plan d'alignement du backend → packages/contract/README.md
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
| le backend | `cd apps/api && pip install -r requirements-dev.txt && cp .env.example .env` (renseigner `SECRET_KEY`), puis `docker compose up -d db && alembic upgrade head && uvicorn app.main:app --reload` |
| les deux ensemble | backend comme ci-dessus, puis dans `apps/mobile/.env.local` : `EXPO_PUBLIC_API_MODE=http` et `EXPO_PUBLIC_API_URL=http://<ip-de-ta-machine>:8000` |

> Le contrat de référence est `packages/contract/openapi.yaml`. Le backend l'implémente entièrement ; `python apps/api/scripts/seed_dev.py +33612345678` remplit une base locale avec des ami·es, des dispos et des évènements pour tester l'app en mode `http` (code SMS de développement : `123456`).

## Qui fait quoi

| Dossier | Relecture | CI |
|---|---|---|
| `apps/mobile`, `design` | front | `.github/workflows/mobile.yml` (lint, typecheck, Jest) |
| `apps/api` | backend | `.github/workflows/api.yml` (pytest, migrations sur PostgreSQL) |
| `packages/contract` | front **et** backend | `.github/workflows/contract.yml` (contrat valide, spec du backend à jour, front dans le contrat, avancement du backend) |

Les relecteurs sont attribués automatiquement par `.github/CODEOWNERS`. Les règles de travail (branches, PR, contrat) sont dans [CONTRIBUTING.md](./CONTRIBUTING.md).

## Déploiement

- **Backend** : Docker (`apps/api/Dockerfile`), sur Render avec **`apps/api` comme dossier racine**. Les migrations sont lancées au démarrage du conteneur.
- **Front** : EAS Build / EAS Update depuis `apps/mobile`.
- **Version web (PWA, mode démo)** : projet Vercel « intentional-app » branché sur le dépôt (dossier racine `apps/mobile`, réglages dans `apps/mobile/vercel.json`), en ligne sur https://intentional-app-jxc-projects.vercel.app. Chaque push sur `main` met la production à jour ; les autres branches ont une préversion protégée. Installation : sur iPhone, Safari › Partager › Sur l'écran d'accueil ; sur Android, Chrome › Installer l'application. Données fictives, n'importe quel code à 6 chiffres : le 06 12 34 56 78 ouvre le compte de démonstration déjà rempli, tout autre numéro crée un nouveau compte (premier lancement), gardé sur le téléphone.
