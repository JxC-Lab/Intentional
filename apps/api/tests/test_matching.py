"""Tests du §7.3 (portés à l'identique) + classement RM-01 et repli RM-03."""
from datetime import datetime as dt

from app.matching import find_common_slots, match, propose_slots


def test_overlap_basic():
    avails = {"alice": [(dt(2026, 10, 3, 18), dt(2026, 10, 3, 22))], "bob": [(dt(2026, 10, 3, 19), dt(2026, 10, 3, 23))]}
    assert find_common_slots(avails) == [(dt(2026, 10, 3, 19), dt(2026, 10, 3, 22))]


def test_overlap_too_short_is_rejected():
    avails = {"alice": [(dt(2026, 10, 3, 18), dt(2026, 10, 3, 19, 30))], "bob": [(dt(2026, 10, 3, 19), dt(2026, 10, 3, 23))]}
    assert find_common_slots(avails, duration_minutes=60) == []
    assert find_common_slots(avails, duration_minutes=30) == [(dt(2026, 10, 3, 19), dt(2026, 10, 3, 19, 30))]


def test_three_users_multiple_slots_and_merge():
    avails = {
        "alice": [(dt(2026, 10, 3, 10), dt(2026, 10, 3, 12)), (dt(2026, 10, 3, 11), dt(2026, 10, 3, 14))],
        "bob": [(dt(2026, 10, 3, 9), dt(2026, 10, 3, 11)), (dt(2026, 10, 3, 13), dt(2026, 10, 3, 18))],
        "chloe": [(dt(2026, 10, 3, 8), dt(2026, 10, 3, 20))],
    }
    assert find_common_slots(avails) == [(dt(2026, 10, 3, 10), dt(2026, 10, 3, 11)), (dt(2026, 10, 3, 13), dt(2026, 10, 3, 14))]


def test_no_overlap_and_empty():
    avails = {"alice": [(dt(2026, 10, 3, 8), dt(2026, 10, 3, 9))], "bob": [(dt(2026, 10, 3, 10), dt(2026, 10, 3, 11))]}
    assert find_common_slots(avails) == []
    assert find_common_slots({}) == []
    assert find_common_slots({"alice": []}) == []


def test_propositions_alignees_au_quart_d_heure_et_soir_d_abord():
    # Samedi 3 octobre 2026, en UTC ; Paris = UTC+2 : 08:10 UTC → propositions de 10:15 et 16:00 locales…
    common = [(dt(2026, 10, 3, 8, 10), dt(2026, 10, 3, 10, 30)), (dt(2026, 10, 3, 16), dt(2026, 10, 3, 18))]
    slots = propose_slots(common, 60)
    assert slots[0] == (dt(2026, 10, 3, 16), dt(2026, 10, 3, 17))  # 18:00 à Paris : soir, en premier
    assert (dt(2026, 10, 3, 8, 15), dt(2026, 10, 3, 9, 15)) in slots
    assert all(s.minute % 15 == 0 for s, _ in slots)
    assert len(propose_slots([(dt(2026, 10, 3, 0), dt(2026, 10, 5, 0))], 60)) == 5


def test_repli_n_moins_1():
    avails = {
        "a": [(dt(2026, 10, 3, 18), dt(2026, 10, 3, 22))],
        "b": [(dt(2026, 10, 3, 18), dt(2026, 10, 3, 22))],
        "c": [(dt(2026, 10, 4, 10), dt(2026, 10, 4, 12))],
    }
    r = match(avails, 60)
    assert r.complete is False and sorted(r.participant_ids) == ["a", "b"] and r.slots
    full = match({k: v for k, v in avails.items() if k != "c"}, 60)
    assert full.complete is True
