"""Algorithme de matching (cahier des charges §7), identique au portage TypeScript du front
(`apps/mobile/src/lib/matching.ts`).

- `find_common_slots` : intersection exacte d'intervalles (§7.2), plages d'au moins `duration` minutes.
- `propose_slots` (RM-01) : découpe en propositions de `duration` minutes alignées sur le quart
  d'heure, triées par jour le plus proche puis soir et week-end d'abord, 5 au plus.
- `match` (RM-03) : si personne ne peut réunir tout le monde, on essaie chaque sous-groupe de N-1.

Les datetimes sont en UTC naïf ; le classement soir / week-end se fait dans le fuseau `MATCHING_TZ`.
"""
import os
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Hashable
from zoneinfo import ZoneInfo

Interval = tuple[datetime, datetime]

LOCAL_TZ = ZoneInfo(os.getenv("MATCHING_TZ", "Europe/Paris"))
QUARTER = timedelta(minutes=15)


def _merge(slots: list[Interval]) -> list[Interval]:
    """Trie et fusionne les plages qui se chevauchent ou se touchent."""
    merged: list[Interval] = []
    for start, end in sorted(s for s in slots if s[0] < s[1]):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


def _intersect(a: list[Interval], b: list[Interval]) -> list[Interval]:
    """Intersection de deux listes d'intervalles triées et fusionnées (O(n+m))."""
    i = j = 0
    out: list[Interval] = []
    while i < len(a) and j < len(b):
        start = max(a[i][0], b[j][0])
        end = min(a[i][1], b[j][1])
        if start < end:
            out.append((start, end))
        if a[i][1] < b[j][1]:
            i += 1
        else:
            j += 1
    return out


def find_common_slots(availabilities: dict[Hashable, list[Interval]], duration_minutes: int = 60) -> list[Interval]:
    """Plages où TOUS les participants sont libres pendant au moins duration_minutes."""
    if not availabilities or duration_minutes <= 0:
        return []
    min_len = timedelta(minutes=duration_minutes)
    common: list[Interval] | None = None
    for slots in availabilities.values():
        user = _merge(slots)
        common = user if common is None else _intersect(common, user)
        if not common:
            return []
    return [(s, e) for s, e in (common or []) if e - s >= min_len]


def _ceil_quarter(dt: datetime) -> datetime:
    base = dt.replace(second=0, microsecond=0)
    if base < dt:
        base += timedelta(minutes=1)
    rem = base.minute % 15
    return base + timedelta(minutes=15 - rem) if rem else base


def _local(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc).astimezone(LOCAL_TZ)


def propose_slots(common: list[Interval], duration_minutes: int, max_slots: int = 5, evening_from: int = 18) -> list[Interval]:
    """RM-01 : propositions de `duration_minutes` alignées sur le quart d'heure, classées par
    (a) jour le plus proche, (b) soir puis week-end, (c) heure de début."""
    length = timedelta(minutes=duration_minutes)
    out: list[Interval] = []
    for s, e in common:
        start = _ceil_quarter(s)
        while start + length <= e:
            out.append((start, start + length))
            start += length

    def key(slot: Interval):
        local = _local(slot[0])
        weekend = local.weekday() >= 5
        evening = local.hour >= evening_from
        return (local.date(), (0 if evening else 2) + (0 if weekend else 1), slot[0])

    return sorted(out, key=key)[:max_slots]


@dataclass
class MatchResult:
    slots: list[Interval]
    participant_ids: list[Hashable]
    complete: bool


def match(availabilities: dict[Hashable, list[Interval]], duration_minutes: int = 60) -> MatchResult:
    """Matching complet avec le repli RM-03 sur les sous-groupes de N-1 participant·es."""
    ids = list(availabilities)
    full = propose_slots(find_common_slots(availabilities, duration_minutes), duration_minutes)
    if full or len(ids) <= 2:
        return MatchResult(full, ids, True)
    best = MatchResult([], [], False)
    for left in ids:
        subset = {k: v for k, v in availabilities.items() if k != left}
        slots = propose_slots(find_common_slots(subset, duration_minutes), duration_minutes)
        better = len(slots) > len(best.slots) or (slots and len(slots) == len(best.slots) and slots[0][0] < best.slots[0][0])
        if better:
            best = MatchResult(slots, list(subset), False)
    return best


def clip(slots: list[Interval], start: datetime | None, end: datetime | None) -> list[Interval]:
    """Restreint des plages à une fenêtre."""
    out = []
    for s, e in slots:
        s2 = max(s, start) if start else s
        e2 = min(e, end) if end else e
        if s2 < e2:
            out.append((s2, e2))
    return out
