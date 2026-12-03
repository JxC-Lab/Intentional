## Quoi et pourquoi

<!-- Une ou deux phrases. Lien vers l'issue, la tâche ou l'écran de la maquette si possible. -->

## Partie(s) touchée(s)

- [ ] `apps/mobile` (front)
- [ ] `apps/api` (backend)
- [ ] `packages/contract` (contrat d'API)
- [ ] `design` (maquettes)

## Contrat d'API

- [ ] Aucune route ni aucun schéma ne change
- [ ] Le contrat change : `packages/contract/openapi.yaml` est modifié dans cette PR
- [ ] Le backend change : il suit `openapi.yaml`, et `openapi.backend.json` est régénéré (`python apps/api/scripts/export_openapi.py`)
- [ ] Un lot de `packages/contract/ECARTS.md` est livré : sa case est cochée

## Vérifications

- [ ] Front : `npm run lint && npm run typecheck && npm test` dans `apps/mobile`
- [ ] Backend : `pytest` dans `apps/api` (+ migration Alembic relue si `models.py` change)
- [ ] Captures d'écran jointes si l'interface change
