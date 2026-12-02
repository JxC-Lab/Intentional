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

Le contrat vit dans `packages/contract` ; voir son [README](./packages/contract/README.md).

1. **Côté backend** : modifier la route, ajouter les tests, puis `python apps/api/scripts/export_openapi.py` et commiter `openapi.backend.json`. Si `models.py` change, générer et relire la migration Alembic.
2. **Côté front** : une route qui n'existe pas encore est marquée `PROPOSED` dans `apps/mobile/src/api/client.ts`, implémentée dans le mock, et le client HTTP renvoie 501 en attendant.
3. Dans les deux cas, mettre à jour `packages/contract/ECARTS.md`.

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
```
