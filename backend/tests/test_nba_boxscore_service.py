import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from nba_wins_pool.main_backend import app
from nba_wins_pool.services import nba_boxscore_service as svc
from nba_wins_pool.services.nba_boxscore_service import (
    NbaBoxScoreService,
    get_nba_boxscore_service,
    parse_boxscore,
)
from nba_wins_pool.utils import cache

# POR at CHA, Dec 19 2026, final in overtime (a real feed response)
FEED = json.loads((Path(__file__).parent / "fixtures" / "sample-nba-boxscore-final.json").read_text())
GAME_ID = "0022600396"


def test_parses_a_final_with_overtime():
    box = parse_boxscore(FEED)
    assert box.game_id == GAME_ID
    assert box.status == 3
    assert box.period_count == 5
    assert [p.label for p in box.home.periods] == ["Q1", "Q2", "Q3", "Q4", "OT1"]
    for team in (box.away, box.home):
        assert sum(p.score for p in team.periods) == team.score
        assert team.stats.bench_points == sum(p.pts for p in team.players if not p.starter)
        assert sum(p.pts for p in team.players) == team.score
    assert len(box.officials) == 3


def test_players_and_why_they_sat():
    home = parse_boxscore(FEED).home
    starters = [p for p in home.players if p.starter]
    assert len(starters) == 5 and all(p.played and p.position for p in starters)
    by_name = {p.short_name: p for p in home.players}
    assert by_name["G. Allen"].min == 38
    assert by_name["K. Knueppel"].not_playing_reason == "Left Hamstring Strain"
    assert by_name["K. Knueppel"].inactive
    # G League two-ways and assignments are left out
    assert "M. Ajayi" not in by_name and "L. McNeeley" not in by_name
    assert by_name["S. James"].not_playing_reason == "DNP"
    assert not by_name["S. James"].inactive
    assert by_name["G. Allen"].not_playing_reason is None


def test_live_game_only_lists_periods_played():
    feed = copy.deepcopy(FEED)
    feed["game"].update(gameStatus=2, period=3)
    box = parse_boxscore(feed)
    assert box.status == 2
    assert box.period_count == 4
    assert [p.label for p in box.away.periods] == ["Q1", "Q2", "Q3"]


def test_before_tip_off_only_inactive_players_have_a_reason():
    feed = copy.deepcopy(FEED)
    feed["game"].update(gameStatus=1, period=0)
    box = parse_boxscore(feed)
    assert box.status == 1
    assert box.home.periods == []
    by_name = {p.short_name: p for p in box.home.players}
    assert by_name["S. James"].not_playing_reason is None
    assert by_name["K. Knueppel"].not_playing_reason == "Left Hamstring Strain"


@pytest.fixture
def service(monkeypatch):
    calls = []
    responses = {}

    def fake_fetch(self, game_id):
        calls.append(game_id)
        return responses.get(game_id)

    monkeypatch.setattr(NbaBoxScoreService, "_fetch", fake_fetch)
    NbaBoxScoreService._load.cache_clear()
    s = NbaBoxScoreService()
    s.calls, s.responses = calls, responses
    yield s
    NbaBoxScoreService._load.cache_clear()


async def test_caches_box_scores_and_missing_ones(service, monkeypatch):
    service.responses[GAME_ID] = FEED
    await service.get_boxscore(GAME_ID)
    await service.get_boxscore(GAME_ID)
    assert service.calls == [GAME_ID]

    assert await service.get_boxscore("0022600400") is None
    assert await service.get_boxscore("0022600400") is None
    assert service.calls == [GAME_ID, "0022600400"]


async def test_box_scores_expire_quickly(service, monkeypatch):
    feed = copy.deepcopy(FEED)
    feed["game"].update(gameStatus=2, period=3)
    service.responses[GAME_ID] = feed
    clock = [1000.0]
    monkeypatch.setattr(cache.time, "monotonic", lambda: clock[0])
    await service.get_boxscore(GAME_ID)
    clock[0] += svc.BOXSCORE_TTL_SECONDS + 1
    await service.get_boxscore(GAME_ID)
    assert service.calls == [GAME_ID, GAME_ID]


async def test_rejects_malformed_ids(service):
    with pytest.raises(ValueError):
        await service.get_boxscore("../odds")
    assert service.calls == []


def test_route(service):
    service.responses[GAME_ID] = FEED
    app.dependency_overrides[get_nba_boxscore_service] = lambda: service
    try:
        client = TestClient(app)
        ok = client.get(f"/api/games/{GAME_ID}/boxscore")
        assert ok.status_code == 200
        assert ok.json()["home"]["tricode"] == "CHA"
        assert client.get("/api/games/0022600400/boxscore").status_code == 404
        assert client.get("/api/games/abc/boxscore").status_code == 422
    finally:
        app.dependency_overrides.pop(get_nba_boxscore_service, None)
