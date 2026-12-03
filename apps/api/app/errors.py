"""Erreurs au format du contrat : `{"error": {"code": "...", "message": "..."}}`.

Dans le code, on lève `ApiError(statut, code, message)` ; les erreurs de FastAPI (404 de route,
405, validation Pydantic…) sont converties au même format.
"""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, headers: dict[str, str] | None = None):
        self.status = status
        self.code = code
        self.message = message
        self.headers = headers


def body(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


_DEFAULT_CODES = {
    400: "bad_request", 401: "unauthorized", 403: "forbidden", 404: "not_found",
    405: "method_not_allowed", 409: "conflict", 410: "gone", 422: "validation_error",
    429: "rate_limited", 501: "not_implemented",
}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError):
        return JSONResponse(body(exc.code, exc.message), status_code=exc.status, headers=exc.headers)

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException):
        message = exc.detail if isinstance(exc.detail, str) else "Erreur"
        return JSONResponse(body(_DEFAULT_CODES.get(exc.status_code, "http_error"), message), status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        where = ".".join(str(p) for p in first.get("loc", []) if p not in ("body", "query", "path"))
        message = f"{where} : {first.get('msg', 'invalide')}" if where else first.get("msg", "Requête invalide")
        return JSONResponse(body("validation_error", message), status_code=422)
