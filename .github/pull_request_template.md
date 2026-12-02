## Quoi et pourquoi

<!-- Une ou deux phrases. Lien vers l'issue, la tâche ou l'écran de la maquette si possible. -->

## Partie(s) touchée(s)

- [ ] `apps/mobile` (front)
- [ ] `apps/api` (backend)
- [ ] `packages/contract` (contrat d'API)
- [ ] `design` (maquettes)

## Contrat d'API

- [ ] Aucune route ni aucun schéma ne change
- [ ] Le backend change : `openapi.backend.json` est régénéré (`python apps/api/scripts/export_openapi.py`)
- [ ] Le front attend une nouvelle route : elle est marquée `PROPOSED` dans `client.ts`, implémentée dans le mock et ajoutée à `packages/contract/ECARTS.md`

## Vérifications

- [ ] Front : `npm run lint && npm run typecheck && npm test` dans `apps/mobile`
- [ ] Backend : `pytest` dans `apps/api` (+ migration Alembic relue si `models.py` change)
- [ ] Captures d'écran jointes si l'interface change
