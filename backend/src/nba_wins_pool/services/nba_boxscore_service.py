"""Box scores for the game page, trimmed from the NBA's live-data feed.

The feed (``cdn.nba.com/static/json/liveData/boxscore/boxscore_{game_id}.json``) is the same CDN the odds and
schedule come from. It appears shortly before tip-off, with the rosters and who is inactive (the injury report)
but no stats; earlier than that the CDN answers 403, which we report as "no box score yet". Each game's box score
is cached briefly and only fetched when someone opens its page.
"""

import asyncio
import logging
import re

import requests
from pydantic import BaseModel

from nba_wins_pool.services.nba_data_service import NbaDataService
from nba_wins_pool.types.nba_game_status import NBAGameStatus
from nba_wins_pool.utils.cache import ttl_cache

logger = logging.getLogger(__name__)

BOXSCORE_URL = "https://cdn.nba.com/static/json/liveData/boxscore/boxscore_{game_id}.json"
GAME_ID_PATTERN = re.compile(r"^\d{10}$")

# Short enough for a live game's page, which refreshes every 30 s; a final or a missing box score is refetched
# just as often, which only costs anything while someone has its page open.
BOXSCORE_TTL_SECONDS = 15

# The feed's reasons for an inactive player, in words. Injuries use the feed's own description instead.
_INACTIVE_REASONS = {
    "INACTIVE_PERSONAL": "Personal reasons",
    "INACTIVE_SUSPENSION": "Suspension",
    "INACTIVE_NOT_WITH_TEAM": "Not with team",
    "INACTIVE_INJURY": "Injury",
}


class BoxScorePeriod(BaseModel):
    label: str
    score: int


class BoxScoreTeamStats(BaseModel):
    fgm: int
    fga: int
    tpm: int
    tpa: int
    ftm: int
    fta: int
    reb: int
    ast: int
    stl: int
    blk: int
    tov: int
    biggest_lead: int
    bench_points: int


class BoxScorePlayer(BaseModel):
    id: int
    name: str
    short_name: str
    position: str | None
    starter: bool
    played: bool
    # Active players who sat out have no reason in the feed; inactive ones do.
    inactive: bool
    not_playing_reason: str | None
    min: int
    pts: int
    reb: int
    ast: int
    stl: int
    blk: int
    tov: int
    fgm: int
    fga: int
    tpm: int
    tpa: int
    ftm: int
    fta: int
    plus_minus: int


class BoxScoreTeam(BaseModel):
    tricode: str
    score: int
    periods: list[BoxScorePeriod]
    stats: BoxScoreTeamStats
    players: list[BoxScorePlayer]


class BoxScore(BaseModel):
    game_id: str
    status: NBAGameStatus
    # Every period the line score should show: regulation plus any overtime played
    period_count: int
    officials: list[str]
    away: BoxScoreTeam
    home: BoxScoreTeam


def _minutes(iso: str | None) -> int:
    """Whole minutes from the feed's ISO duration, e.g. ``PT38M39.00S`` -> 38."""
    match = re.match(r"PT(\d+)M", iso or "")
    return int(match.group(1)) if match else 0


def _period_label(period: dict) -> str:
    number = period["period"]
    return f"Q{number}" if period.get("periodType") == "REGULAR" else f"OT{number - 4}"


def _not_playing_reason(player: dict, started: bool) -> str | None:
    """Why a player didn't play. Before tip-off only inactive players have a reason (the injury report)."""
    if player.get("played") == "1":
        return None
    if player.get("status") != "INACTIVE":
        return "DNP" if started else None
    reason = player.get("notPlayingReason")
    if reason == "INACTIVE_INJURY" and player.get("notPlayingDescription"):
        return player["notPlayingDescription"]
    return _INACTIVE_REASONS.get(reason or "", "Inactive")


def _is_g_league(player: dict) -> bool:
    """Two-way and assigned players who are with the G League team: left out, they aren't news."""
    return (player.get("notPlayingReason") or "").startswith("INACTIVE_GLEAGUE")


def _player(raw: dict, started: bool) -> BoxScorePlayer:
    s = raw.get("statistics", {})
    return BoxScorePlayer(
        id=raw["personId"],
        name=raw.get("name", ""),
        short_name=raw.get("nameI", raw.get("name", "")),
        position=raw.get("position") or None,
        starter=raw.get("starter") == "1",
        played=raw.get("played") == "1",
        inactive=raw.get("status") == "INACTIVE",
        not_playing_reason=_not_playing_reason(raw, started),
        min=_minutes(s.get("minutes")),
        pts=s.get("points", 0),
        reb=s.get("reboundsTotal", 0),
        ast=s.get("assists", 0),
        stl=s.get("steals", 0),
        blk=s.get("blocks", 0),
        tov=s.get("turnovers", 0),
        fgm=s.get("fieldGoalsMade", 0),
        fga=s.get("fieldGoalsAttempted", 0),
        tpm=s.get("threePointersMade", 0),
        tpa=s.get("threePointersAttempted", 0),
        ftm=s.get("freeThrowsMade", 0),
        fta=s.get("freeThrowsAttempted", 0),
        plus_minus=round(s.get("plusMinusPoints", 0)),
    )


def _team(raw: dict, periods_played: int, started: bool) -> BoxScoreTeam:
    s = raw.get("statistics", {})
    return BoxScoreTeam(
        tricode=raw["teamTricode"],
        score=raw.get("score", 0),
        # The feed lists every regulation period from the start, with 0 for ones not played yet
        periods=[
            BoxScorePeriod(label=_period_label(p), score=p.get("score", 0))
            for p in raw.get("periods", [])
            if p["period"] <= periods_played
        ],
        stats=BoxScoreTeamStats(
            fgm=s.get("fieldGoalsMade", 0),
            fga=s.get("fieldGoalsAttempted", 0),
            tpm=s.get("threePointersMade", 0),
            tpa=s.get("threePointersAttempted", 0),
            ftm=s.get("freeThrowsMade", 0),
            fta=s.get("freeThrowsAttempted", 0),
            reb=s.get("reboundsTotal", 0),
            ast=s.get("assists", 0),
            stl=s.get("steals", 0),
            blk=s.get("blocks", 0),
            # Like rebounds, the team total includes team turnovers no player is charged with
            tov=s.get("turnoversTotal", s.get("turnovers", 0)),
            biggest_lead=s.get("biggestLead", 0),
            bench_points=s.get("benchPoints", 0),
        ),
        players=[_player(p, started) for p in raw.get("players", []) if not _is_g_league(p)],
    )


def parse_boxscore(feed: dict) -> BoxScore:
    """Trim the NBA feed to the fields the game page shows."""
    game = feed["game"]
    status = NBAGameStatus(game.get("gameStatus", NBAGameStatus.PREGAME))
    periods_played = game.get("period", 0)
    regulation = game.get("regulationPeriods", 4)
    officials = sorted(game.get("officials", []), key=lambda o: o.get("assignment", ""))
    return BoxScore(
        game_id=game["gameId"],
        status=status,
        period_count=max(regulation, periods_played),
        officials=[o.get("nameI") or o.get("name", "") for o in officials],
        away=_team(game["awayTeam"], periods_played, started=status != NBAGameStatus.PREGAME),
        home=_team(game["homeTeam"], periods_played, started=status != NBAGameStatus.PREGAME),
    )


class NbaBoxScoreService:
    def _fetch(self, game_id: str) -> dict | None:
        response = requests.get(
            BOXSCORE_URL.format(game_id=game_id), headers=NbaDataService._NBA_CDN_HEADERS, timeout=10
        )
        if response.status_code in (403, 404):
            return None
        response.raise_for_status()
        return response.json()

    @ttl_cache(ttl_seconds=BOXSCORE_TTL_SECONDS)
    async def _load(self, game_id: str) -> BoxScore | None:
        feed = await asyncio.to_thread(self._fetch, game_id)
        return parse_boxscore(feed) if feed else None

    async def get_boxscore(self, game_id: str) -> BoxScore | None:
        """The game's box score, or None before tip-off, when the NBA has none yet. ``game_id`` must be 10 digits."""
        if not GAME_ID_PATTERN.match(game_id):
            raise ValueError(f"invalid game id: {game_id!r}")
        return await self._load(game_id)


def get_nba_boxscore_service() -> NbaBoxScoreService:
    return NbaBoxScoreService()
