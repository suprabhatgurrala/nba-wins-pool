from typing import Any
from uuid import UUID

import pandas as pd
from fastapi import Depends

from nba_wins_pool.repositories.auction_repository import (
    AuctionRepository,
    get_auction_repository,
)
from nba_wins_pool.repositories.roster_repository import (
    RosterRepository,
    get_roster_repository,
)
from nba_wins_pool.repositories.roster_slot_repository import (
    RosterSlotRepository,
    get_roster_slot_repository,
)
from nba_wins_pool.repositories.team_repository import (
    TeamRepository,
    get_team_repository,
)
from nba_wins_pool.services.nba_data_service import (
    NbaDataService,
    NBAGameStatus,
    get_nba_data_service,
)
from nba_wins_pool.services.pool_season_service import (
    PoolSeasonService,
    get_pool_season_service,
)
from nba_wins_pool.types.season_str import SeasonStr
from nba_wins_pool.utils.result_cache import result_cache

UNDRAFTED_ROSTER_NAME = "Undrafted"


class WinsRaceService:
    def __init__(
        self,
        roster_repository: RosterRepository,
        roster_slot_repository: RosterSlotRepository,
        team_repository: TeamRepository,
        nba_data_service: NbaDataService,
        pool_season_service: PoolSeasonService,
        auction_repository: AuctionRepository,
    ) -> None:
        self.auction_repository = auction_repository
        self.roster_repository = roster_repository
        self.roster_slot_repository = roster_slot_repository
        self.team_repository = team_repository
        self.nba_data_service = nba_data_service
        self.pool_season_service = pool_season_service

    async def get_wins_race(self, pool_id: UUID, season: SeasonStr) -> dict[str, Any]:
        """Generate cumulative wins and losses time series data for each roster."""
        current = season == await self.nba_data_service.get_current_season_async()
        checked_at = await self.nba_data_service.get_live_checked_at(season)
        data = await result_cache.get(
            ("wins_race", pool_id, season), lambda: self._compute_wins_race(pool_id, season), current=current
        )
        data["nba_checked_at"] = checked_at.isoformat() if checked_at else None
        return data

    async def _compute_wins_race(self, pool_id: UUID, season: SeasonStr) -> dict[str, Any]:
        game_df = await self.nba_data_service.get_game_data(season)

        mappings = await self.pool_season_service.get_team_roster_mappings(
            pool_id=pool_id,
            season=season,
            undrafted_name=UNDRAFTED_ROSTER_NAME,
        )
        teams_df = mappings.teams_df
        roster_names = mappings.roster_names

        roster_metadata = self._build_roster_metadata(roster_names)
        milestones_metadata = await self._load_milestones(season)

        # Handle empty games case
        if game_df.empty:
            return {
                "data": [],
                "metadata": {
                    "rosters": roster_metadata,
                    "milestones": milestones_metadata,
                },
            }

        for col in ["home_team", "away_team", "winning_team", "losing_team"]:
            roster_col = col.replace("_team", "_roster")
            game_df[roster_col] = game_df[col].map(teams_df["roster_name"]).fillna(UNDRAFTED_ROSTER_NAME)

        completed_games = game_df[game_df["status"] == NBAGameStatus.FINAL].copy()

        if completed_games.empty:
            return {
                "data": [],
                "metadata": {
                    "rosters": roster_metadata,
                    "milestones": milestones_metadata,
                },
            }

        completed_games["date"] = completed_games["date_time"].dt.strftime("%Y-%m-%d")

        drafted_games = completed_games[
            (completed_games["winning_roster"].notna()) & (completed_games["winning_roster"] != UNDRAFTED_ROSTER_NAME)
        ].copy()

        roster_totals = (
            drafted_games.groupby("winning_roster")
            .size()
            .reset_index(name="total_wins")
            .sort_values("total_wins", ascending=False)
        )

        ordered_rosters = roster_totals["winning_roster"].tolist()
        for roster in roster_metadata:
            roster_name = roster["name"]
            if roster_name not in ordered_rosters:
                ordered_rosters.append(roster_name)

        auction_date = await self._get_auction_date(pool_id, season)
        start_date = min(completed_games["date"].min(), auction_date or completed_games["date"].min())
        end_date = max(completed_games["date"].max(), auction_date or completed_games["date"].max())
        all_dates = pd.date_range(start_date, end_date).strftime("%Y-%m-%d").tolist()

        date_roster_index = pd.MultiIndex.from_product([all_dates, ordered_rosters], names=["date", "roster"])
        date_roster_df = pd.DataFrame(index=date_roster_index).reset_index()

        daily_wins = (
            drafted_games.groupby(["date", "winning_roster"])
            .size()
            .reset_index(name="daily_wins")
            .rename(columns={"winning_roster": "roster"})
        )
        daily_losses = (
            completed_games[completed_games["losing_roster"] != UNDRAFTED_ROSTER_NAME]
            .groupby(["date", "losing_roster"])
            .size()
            .reset_index(name="daily_losses")
            .rename(columns={"losing_roster": "roster"})
        )

        timeseries_df = (
            date_roster_df.merge(daily_wins, on=["date", "roster"], how="left")
            .merge(daily_losses, on=["date", "roster"], how="left")
            .fillna(0)
        )
        timeseries_df = timeseries_df.sort_values(["roster", "date"])
        timeseries_df["wins"] = timeseries_df.groupby("roster")["daily_wins"].cumsum().astype(int)
        timeseries_df["losses"] = timeseries_df.groupby("roster")["daily_losses"].cumsum().astype(int)

        if auction_date:
            timeseries_df = timeseries_df[timeseries_df["date"] >= auction_date]

        result_data = timeseries_df[["date", "roster", "wins", "losses"]].to_dict("records")

        return {
            "data": result_data,
            "metadata": {
                "rosters": [{"name": roster} for roster in ordered_rosters],
                "milestones": milestones_metadata,
            },
        }

    def _build_roster_metadata(self, roster_names: Any) -> list[dict[str, str]]:
        unique_names = sorted({name for name in roster_names if name != UNDRAFTED_ROSTER_NAME})
        return [{"name": name} for name in unique_names]

    async def _get_auction_date(self, pool_id: UUID, season: SeasonStr) -> str | None:
        """Return the pool's auction date for the season as YYYY-MM-DD in US/Eastern, if it has started."""
        auctions = await self.auction_repository.get_all(pool_id=pool_id, season=season, status=None)
        auction_at = next((a.started_at or a.completed_at for a in auctions if a.started_at or a.completed_at), None)
        if auction_at is None:
            return None
        return pd.Timestamp(auction_at, tz="UTC").tz_convert("US/Eastern").strftime("%Y-%m-%d")

    async def _load_milestones(self, season_year: str | None) -> list[dict[str, Any]]:
        """Load milestones for a given season from the NBA schedule and ESPN season data."""
        if not season_year:
            return []
        return await self.nba_data_service.get_season_milestones(season_year)


async def get_wins_race_service(
    roster_repo: RosterRepository = Depends(get_roster_repository),
    roster_slot_repo: RosterSlotRepository = Depends(get_roster_slot_repository),
    team_repo: TeamRepository = Depends(get_team_repository),
    pool_season_service: PoolSeasonService = Depends(get_pool_season_service),
    nba_data_service: NbaDataService = Depends(get_nba_data_service),
    auction_repo: AuctionRepository = Depends(get_auction_repository),
) -> WinsRaceService:
    return WinsRaceService(
        auction_repository=auction_repo,
        roster_repository=roster_repo,
        roster_slot_repository=roster_slot_repo,
        team_repository=team_repo,
        nba_data_service=nba_data_service,
        pool_season_service=pool_season_service,
    )
