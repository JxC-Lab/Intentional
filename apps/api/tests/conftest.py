import os

# Variables d'environnement de test, AVANT d'importer l'app
os.environ["SECRET_KEY"] = "test-secret-key-uniquement-pour-les-tests-0123456789"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["ENV"] = "test"
os.environ["OTP_PROVIDER"] = "console"
os.environ["OTP_DEV_CODE"] = "123456"
os.environ["ENSEMBLE_CODES"] = "ENSEMBLE-2026,BOITE-0001"
os.environ["PUSH_PROVIDER"] = "none"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import rate_limit
from app.database import Base, get_db
from app.main import app

API = "/api/v1"


@pytest.fixture()
def engine():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    return engine


@pytest.fixture()
def session_factory(engine):
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture()
def client(session_factory):
    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    rate_limit.reset()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def login(client):
    """login("+33600000001", "Chloé") → en-têtes Authorization ; crée le compte au premier appel."""
    def _login(phone: str, name: str | None = None) -> dict:
        assert client.post(f"{API}/auth/otp/request", json={"phone_e164": phone}).status_code == 204
        r = client.post(f"{API}/auth/otp/verify", json={"phone_e164": phone, "code": "123456"})
        assert r.status_code == 200, r.text
        headers = {"Authorization": f"Bearer {r.json()['access_token']}"}
        if name:
            assert client.patch(f"{API}/users/me", json={"display_name": name}, headers=headers).status_code == 200
        return headers
    return _login


@pytest.fixture()
def me_id(client):
    def _id(headers: dict) -> str:
        return client.get(f"{API}/users/me", headers=headers).json()["id"]
    return _id


@pytest.fixture()
def befriend(client, me_id):
    """Rend deux comptes ami·es (demande puis acceptation)."""
    def _befriend(a: dict, b: dict, circle_a: str = "intime", circle_b: str = "proche") -> None:
        r = client.post(f"{API}/friends/requests", json={"user_id": me_id(b), "circle": circle_a}, headers=a)
        assert r.status_code == 201, r.text
        r = client.patch(f"{API}/friends/requests/{me_id(a)}", json={"status": "accepted", "circle": circle_b}, headers=b)
        assert r.status_code == 200, r.text
    return _befriend
