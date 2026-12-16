# Contrat d'API

Ce dossier est la frontière entre `apps/api` (backend) et `apps/mobile` (front). Toute modification d'API passe par lui, dans la même PR que le code qui la change, pour que les deux côtés voient l'impact avant de fusionner.

**Décision du 3 décembre 2026 : le contrat de référence est celui du front.** C'est le backend qui s'aligne sur lui (plan dans [`ECARTS.md`](./ECARTS.md)).

| Fichier | Contenu | Qui le modifie |
|---|---|---|
| `openapi.yaml` | **Contrat de référence** : routes du cahier des charges §6 sous `/api/v1`, plus les routes proposées par le design (`x-status: proposed`). | Écrit à la main, relu par le front **et** le backend |
| `openapi.backend.json` | Ce que le backend expose réellement, **généré** depuis `apps/api`. | Personne à la main : `python apps/api/scripts/export_openapi.py` |
| `ECARTS.md` | Plan d'alignement du backend, lot par lot, et écarts relevés au départ. | Celui ou celle qui livre un lot coche sa case |
| `scripts/compare.py` | Compare le contrat au backend et au front. | — |

## Règles

1. **Changer le contrat** (nouvelle route, champ, code d'erreur) : modifier `openapi.yaml` dans une PR dédiée ou avec le code qui l'utilise. Une route que le backend n'a pas encore prend `x-status: proposed`.
2. **Le backend change** : régénérer `openapi.backend.json` et le commiter. La CI échoue s'il n'est pas à jour.
3. **Le front appelle une route** : elle doit exister dans `openapi.yaml`. La CI échoue sinon. En attendant le backend, le front la sert depuis son mock (`apps/mobile/src/api/mock`).
4. Une PR qui touche ce dossier demande la relecture des deux côtés (`.github/CODEOWNERS`).

## Commandes

```bash
python apps/api/scripts/export_openapi.py          # régénère openapi.backend.json
python apps/api/scripts/export_openapi.py --check  # vérifie qu'il est à jour (CI)
python packages/contract/scripts/compare.py        # avancement du backend + routes du front hors contrat
```

Pas besoin de base de données : la spec du backend est calculée à partir des routes FastAPI. `compare.py` n'a besoin que de PyYAML.

## Étape suivante

Une fois les lots L1 et L2 livrés, les types TypeScript du front pourront être générés depuis `openapi.yaml` (par exemple avec `openapi-typescript`) au lieu d'être écrits à la main dans `apps/mobile/src/api/types.ts`, et `compare.py` pourra devenir bloquant pour les routes déjà livrées.
