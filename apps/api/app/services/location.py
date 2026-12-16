"""Relais temps réel des positions (§8), en mémoire.

- Une position n'est gardée que tant que la personne partage ou regarde un partage, et au plus
  `POSITION_TTL` : aucun historique, rien en base.
- Un message n'est relayé qu'aux destinataires d'un partage actif, avec une distance calculée ici
  et arrondie à 100 m.

Une seule instance : pour en faire tourner plusieurs, remplacer `positions` et la diffusion par
Redis (clés `loc:{share_id}` et pub/sub du §5) sans changer le routeur.
"""
import asyncio
import math
import time
import uuid
from dataclasses import dataclass

from fastapi import WebSocket

POSITION_TTL = 10 * 60


@dataclass
class Position:
    lat: float
    lng: float
    at: float


class Hub:
    def __init__(self) -> None:
        self.sockets: dict[uuid.UUID, set[WebSocket]] = {}
        self.positions: dict[uuid.UUID, Position] = {}
        self.lock = asyncio.Lock()

    async def join(self, user_id: uuid.UUID, ws: WebSocket) -> None:
        async with self.lock:
            self.sockets.setdefault(user_id, set()).add(ws)

    async def leave(self, user_id: uuid.UUID, ws: WebSocket) -> None:
        async with self.lock:
            conns = self.sockets.get(user_id, set())
            conns.discard(ws)
            if not conns:
                self.sockets.pop(user_id, None)
                self.positions.pop(user_id, None)

    def set_position(self, user_id: uuid.UUID, lat: float, lng: float) -> None:
        self.positions[user_id] = Position(lat, lng, time.monotonic())

    def position(self, user_id: uuid.UUID) -> Position | None:
        p = self.positions.get(user_id)
        if p and time.monotonic() - p.at > POSITION_TTL:
            self.positions.pop(user_id, None)
            return None
        return p

    def forget(self, user_id: uuid.UUID) -> None:
        self.positions.pop(user_id, None)

    async def send(self, user_id: uuid.UUID, message: dict) -> None:
        for ws in list(self.sockets.get(user_id, ())):
            try:
                await ws.send_json(message)
            except Exception:  # connexion fermée entre-temps
                pass


def haversine_m(a: Position, b: Position) -> float:
    r = 6_371_000
    p1, p2 = math.radians(a.lat), math.radians(b.lat)
    dp, dl = p2 - p1, math.radians(b.lng - a.lng)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def round100(meters: float) -> int:
    return int(round(meters / 100) * 100)


hub = Hub()
