"""Limitation de débit en mémoire, par fenêtre glissante (§10 : OTP, contacts, invitations…).

Valable pour une seule instance. Avec plusieurs instances, remplacer `_hits` par Redis
(clés `rl:{route}:{id}` du §5) sans changer l'appel `check(...)`.
"""
import time
from collections import defaultdict, deque
from threading import Lock

from app.errors import ApiError

_hits: dict[str, deque[float]] = defaultdict(deque)
_lock = Lock()


def check(key: str, limit: int, window_s: int) -> None:
    now = time.monotonic()
    with _lock:
        hits = _hits[key]
        while hits and hits[0] <= now - window_s:
            hits.popleft()
        if len(hits) >= limit:
            retry = int(window_s - (now - hits[0])) + 1
            raise ApiError(429, "rate_limited", "Trop de tentatives, réessaie plus tard", {"Retry-After": str(retry)})
        hits.append(now)


def reset() -> None:
    """Pour les tests."""
    with _lock:
        _hits.clear()
