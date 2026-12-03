"""API Intentional — contrat : packages/contract/openapi.yaml (préfixe /api/v1)."""
from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app import config, errors
from app.routers import agenda, auth, friends, hangouts, invites, location, misc, users

# Le schéma de la base est géré par Alembic (`alembic upgrade head`), lancé au démarrage du
# conteneur (voir Dockerfile).

app = FastAPI(title="Intentional API", version="1.0.0", docs_url="/docs", openapi_url="/openapi.json")
errors.install(app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

v1 = APIRouter(prefix="/api/v1")
for module in (auth, users, friends, hangouts, agenda, invites, location, misc):
    v1.include_router(module.router)
app.include_router(v1)
app.include_router(invites.public)  # page web publique /i/{token}


@app.get("/health", tags=["Infra"])
def health_check():
    return {"status": "ok"}


def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema
    schema = get_openapi(title=app.title, version=app.version, routes=app.routes)
    schema.setdefault("components", {})["securitySchemes"] = {"bearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}}
    schema["security"] = [{"bearerAuth": []}]
    # FastAPI ne décrit pas les WebSockets : on documente la route à la main (voir location.py).
    schema["paths"]["/api/v1/ws/location"] = {"get": {
        "tags": ["L4 — improvisé"], "summary": "WebSocket des positions autorisées", "security": [],
        "parameters": [{"name": "token", "in": "query", "required": True, "schema": {"type": "string"}}],
        "responses": {"101": {"description": "Protocole basculé en WebSocket"}},
    }}
    app.openapi_schema = schema
    return schema


app.openapi = custom_openapi
