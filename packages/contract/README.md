# Contrat d'API

Ce dossier est la frontière entre `apps/api` (backend) et `apps/mobile` (front). Toute modification d'API passe par lui, dans la même PR que le code qui la change, pour que les deux équipes voient l'impact avant de fusionner.

| Fichier | Contenu | Qui le modifie |
|---|---|---|
| `openapi.backend.json` | Spec OpenAPI **générée** depuis `apps/api`. Elle décrit ce que le backend expose réellement. | Personne à la main : `python apps/api/scripts/export_openapi.py` |
| `ECARTS.md` | Différences entre ce que le front attend (cahier des charges §6 + routes PROPOSÉES par le design) et ce que le backend expose. | Quiconque ajoute ou change une route, d'un côté ou de l'autre |

## Règles

1. **Le backend change une route ou un schéma** : régénérer `openapi.backend.json` et le commiter. La CI (`contract.yml`) échoue si le fichier n'est pas à jour.
2. **Le front a besoin d'une route qui n'existe pas** : l'ajouter dans `apps/mobile/src/api/client.ts` avec un commentaire `PROPOSED`, l'implémenter dans le mock, faire renvoyer 501 au client HTTP, et l'ajouter dans `ECARTS.md`.
3. **Une PR qui touche ce dossier** demande la relecture des deux côtés (voir `.github/CODEOWNERS`).

## Régénérer

```bash
cd apps/api
python scripts/export_openapi.py          # écrit openapi.backend.json
python scripts/export_openapi.py --check  # ce que lance la CI
```

Pas besoin de base de données : la spec est calculée à partir des routes FastAPI.

## Étape suivante (après la décision sur `ECARTS.md`)

Le contrat retenu deviendra la source de vérité (`openapi.yaml`). Les types TypeScript du front en seront générés (par exemple avec `openapi-typescript`) au lieu d'être écrits à la main dans `apps/mobile/src/api/types.ts`, et la CI comparera la spec générée par le backend à ce contrat.
