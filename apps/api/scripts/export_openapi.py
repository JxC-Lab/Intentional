"""Écrit la spec OpenAPI de l'API dans packages/contract/openapi.backend.json.

    python scripts/export_openapi.py          # régénère le fichier
    python scripts/export_openapi.py --check  # échoue si le fichier n'est pas à jour (CI)

Aucune base n'est nécessaire : la spec est calculée à partir des routes FastAPI.
"""
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("SECRET_KEY", "export-openapi-uniquement-pas-une-vraie-cle-0123456789")
os.environ.setdefault("DATABASE_URL", "sqlite://")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import app  # noqa: E402

TARGET = Path(__file__).resolve().parents[3] / "packages" / "contract" / "openapi.backend.json"


def main() -> int:
    spec = json.dumps(app.openapi(), indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    if "--check" in sys.argv:
        current = TARGET.read_text(encoding="utf-8") if TARGET.exists() else ""
        if current != spec:
            print(f"{TARGET} n'est pas à jour : lance `python scripts/export_openapi.py` et commite le résultat.")
            return 1
        print("Contrat OpenAPI à jour.")
        return 0
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(spec, encoding="utf-8")
    print(f"Écrit : {TARGET}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
