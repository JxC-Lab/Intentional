"""Compare le contrat cible (openapi.yaml) au backend et au front.

    python packages/contract/scripts/compare.py              # rapport en Markdown
    python packages/contract/scripts/compare.py --summary F  # écrit aussi le rapport dans F (CI)

Deux vérifications :
1. **Front → contrat (bloquante)** : chaque appel de `apps/mobile/src/api/http.ts` doit exister dans
   `openapi.yaml`. Le script échoue sinon : le front ne doit pas dépendre d'une route hors contrat.
2. **Backend → contrat (suivi)** : quelles routes du contrat `openapi.backend.json` expose déjà sous
   `/api/v1`. Ce n'est pas bloquant tant que l'alignement du backend est en cours (voir ECARTS.md).

Dépendance : PyYAML.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[3]
CONTRACT = ROOT / "packages" / "contract" / "openapi.yaml"
BACKEND = ROOT / "packages" / "contract" / "openapi.backend.json"
FRONT = ROOT / "apps" / "mobile" / "src" / "api" / "http.ts"
METHODS = {"get", "post", "put", "patch", "delete"}
PREFIX = "/api/v1"


def norm(path: str) -> str:
    """`/hangouts/{hangout_id}/` → `/hangouts/{}`."""
    path = re.sub(r"\{[^}]+\}", "{}", path)
    return path.rstrip("/") or "/"


def contract_routes() -> dict[tuple[str, str], dict]:
    spec = yaml.safe_load(CONTRACT.read_text(encoding="utf-8"))
    out = {}
    for path, item in spec["paths"].items():
        for method, op in item.items():
            if method in METHODS:
                out[(method.upper(), norm(path))] = {"path": path, "proposed": op.get("x-status") == "proposed", "tag": (op.get("tags") or [""])[0]}
    return out


def backend_routes() -> set[tuple[str, str]]:
    spec = json.loads(BACKEND.read_text(encoding="utf-8"))
    out = set()
    for path, item in spec["paths"].items():
        for method in item:
            if method in METHODS:
                p = path[len(PREFIX):] if path.startswith(PREFIX) else None
                # Hors préfixe : seule la page publique /i/{token} est attendue à la racine.
                if p is None and path.startswith("/i/"):
                    p = path
                if p is not None:
                    out.add((method.upper(), norm(p)))
    return out


def front_routes() -> set[tuple[str, str]]:
    src = FRONT.read_text(encoding="utf-8")
    out = set()
    for method, raw in re.findall(r"this\.request(?:<[^>]*>)?\('(GET|POST|PUT|PATCH|DELETE)',\s*[`'\"]([^`'\"]+)", src):
        path = re.sub(r"\$\{[^}]+\}", "{}", raw.split("?")[0].split("${params")[0])
        out.add((method, norm(path)))
    if "/ws/location" in src:
        out.add(("GET", "/ws/location"))
    return out


def main() -> int:
    target = contract_routes()
    backend = backend_routes()
    front = front_routes()
    lines = ["# Alignement sur le contrat d'API", ""]

    unknown = sorted(front - target.keys())
    if unknown:
        lines += ["## ❌ Le front appelle des routes absentes du contrat", ""]
        lines += [f"- `{m} {p}`" for m, p in unknown] + [""]

    done = [k for k in target if k in backend]
    lines += [f"## Backend : {len(done)} / {len(target)} routes du contrat exposées sous `{PREFIX}`", ""]
    lines += ["| Lot | Route | Backend | Front |", "|---|---|---|---|"]
    for (m, p), info in target.items():
        mark = "✅" if (m, p) in backend else "—"
        used = "utilisée" if (m, p) in front else ("mock seulement" if info["proposed"] else "")
        proposed = " *(proposée)*" if info["proposed"] else ""
        lines.append(f"| {info['tag']} | `{m} {info['path']}`{proposed} | {mark} | {used} |")

    report = "\n".join(lines) + "\n"
    print(report)
    if "--summary" in sys.argv:
        Path(sys.argv[sys.argv.index("--summary") + 1]).write_text(report, encoding="utf-8")
    return 1 if unknown else 0


if __name__ == "__main__":
    sys.exit(main())
