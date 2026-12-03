# Contribuer à Intentional

## Branches et PR

- `main` est toujours déployable. On ne pousse jamais directement dessus : tout passe par une PR.
- Une branche par sujet, préfixée par la partie touchée : `mobile/agenda-semaine`, `api/auth-otp`, `contract/routes-agenda`, `design/ecran-profil`.
- Une PR = un sujet. Si elle touche le front **et** le backend, c'est presque toujours parce que le contrat change : voir plus bas.
- La CI de la partie touchée doit être verte, et au moins une personne de `CODEOWNERS` doit approuver.
- Messages de commit en français, à l'impératif ou au présent, préfixés par la partie : `mobile : …`, `api : …`, `contract : …`.

## Front et backend restent indépendants

- `apps/mobile` n'importe rien de `apps/api`, et inversement.
- Le front peut avancer sans backend : `EXPO_PUBLIC_API_MODE=mock` (par défaut) utilise `apps/mobile/src/api/mock`, qui applique les mêmes règles métier que le backend (contrôle d'accès, plafond de participant·es…).
- Le backend peut avancer sans front : `/docs` (Swagger) et `pytest` suffisent.

## Changer l'API

Le contrat de référence est `packages/contract/openapi.yaml` ; voir son [README](./packages/contract/README.md). C'est le backend qui s'aligne sur lui.

1. **Nouvelle route ou nouveau champ** : l'écrire d'abord dans `openapi.yaml` (avec `x-status: proposed` tant que le backend ne l'a pas), relu par les deux côtés.
2. **Côté backend** : implémenter selon le contrat, ajouter les tests, puis `python apps/api/scripts/export_openapi.py` et commiter `openapi.backend.json`. Si `models.py` change, générer et relire la migration Alembic. Cocher le lot livré dans `ECARTS.md`.
3. **Côté front** : appeler la route dans `apps/mobile/src/api/http.ts` et l'implémenter dans le mock, qui sert l'app tant que le backend ne l'a pas.

## Design

- La maquette de référence est `design/maquettes/Intentional App.dc.html` ; la spécification à implémenter est `design/HANDOFF-v2.md`.
- Les couleurs passent par les tokens de `apps/mobile/src/design-system/theme.ts`, jamais en dur. Chaque nouvelle paire texte/fond est ajoutée au test de contraste AA.
- Les chaînes de l'interface vont dans `apps/mobile/src/i18n/fr.ts`.

## Vérifier avant d'ouvrir une PR

```bash
# front
cd apps/mobile && npm run lint && npm run typecheck && npm test
# backend
cd apps/api && pytest
# contrat
python apps/api/scripts/export_openapi.py --check
python packages/contract/scripts/compare.py
```
