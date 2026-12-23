import uuid
from datetime import datetime
from typing import List

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from nba_wins_pool.db.core import get_db_session
from nba_wins_pool.models.roster import Roster
from nba_wins_pool.models.roster_slot import RosterSlot
from nba_wins_pool.models.simulation_results import SimulationRosterResult, SimulationRun, SimulationTeamResult


class SimulationResultsRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_latest_team_results(self, season: str) -> List[SimulationTeamResult]:
        """Return the team rows of the season's most recent run, or [] when none is stored yet."""
        latest_run = (
            select(SimulationRun.id)
            .where(SimulationRun.season == season)
            .order_by(SimulationRun.simulated_at.desc())
            .limit(1)
            .scalar_subquery()
        )
        stmt = select(SimulationTeamResult).where(SimulationTeamResult.run_id == latest_run)
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_latest_roster_results(
        self, season: str, pool_id: uuid.UUID
    ) -> tuple[List[SimulationRosterResult], datetime | None]:
        """Return the pool's roster rows from the season's most recent run that has any, and when it ran."""
        latest_run = (
            select(SimulationRun.id)
            .join(SimulationRosterResult, SimulationRosterResult.run_id == SimulationRun.id)
            .where(SimulationRun.season == season, SimulationRosterResult.pool_id == pool_id)
            .order_by(SimulationRun.simulated_at.desc())
            .limit(1)
            .scalar_subquery()
        )
        stmt = (
            select(SimulationRosterResult, SimulationRun.simulated_at)
            .join(SimulationRun, SimulationRun.id == SimulationRosterResult.run_id)
            .where(SimulationRosterResult.run_id == latest_run, SimulationRosterResult.pool_id == pool_id)
        )
        rows = (await self.session.execute(stmt)).all()
        if not rows:
            return [], None
        return [result for result, _ in rows], rows[0][1]

    async def get_team_projected_wins_at(
        self, season: str, pool_id: uuid.UUID, cutoff: datetime
    ) -> dict[uuid.UUID, float]:
        """Return each team's projected wins, by team id, at the last run at or before *cutoff*.

        Falls back to the first run when none is that old. Only runs with the pool's roster results count, so
        the run is the one the pool's win probability history starts the same range from.
        """
        pool_runs = (
            select(SimulationRun.id)
            .join(SimulationRosterResult, SimulationRosterResult.run_id == SimulationRun.id)
            .where(SimulationRun.season == season, SimulationRosterResult.pool_id == pool_id)
            .limit(1)
        )
        run_id = (
            await self.session.execute(
                pool_runs.where(SimulationRun.simulated_at <= cutoff).order_by(SimulationRun.simulated_at.desc())
            )
        ).scalar_one_or_none()
        if run_id is None:
            run_id = (await self.session.execute(pool_runs.order_by(SimulationRun.simulated_at))).scalar_one_or_none()
        stmt = select(SimulationTeamResult.team_id, SimulationTeamResult.projected_wins).where(
            SimulationTeamResult.run_id == run_id
        )
        return {team_id: wins for team_id, wins in (await self.session.execute(stmt)).all()}

    async def get_roster_history(self, season: str, pool_id: uuid.UUID) -> List[tuple[datetime, uuid.UUID, float]]:
        """Return (simulated_at, roster_id, win_pct) for every stored run of the pool's season, oldest first."""
        stmt = (
            select(SimulationRun.simulated_at, SimulationRosterResult.roster_id, SimulationRosterResult.win_pct)
            .join(SimulationRun, SimulationRun.id == SimulationRosterResult.run_id)
            .where(SimulationRun.season == season, SimulationRosterResult.pool_id == pool_id)
            .order_by(SimulationRun.simulated_at)
        )
        return [tuple(row) for row in (await self.session.execute(stmt)).all()]

    async def get_roster_expected_wins_history(
        self, season: str, pool_id: uuid.UUID
    ) -> List[tuple[datetime, uuid.UUID, float]]:
        """Return (simulated_at, roster_id, expected_wins) for every stored run of the season, oldest first.

        A roster's expected wins at a run is the sum of its teams' projected wins, as the leaderboard's Sim is.
        """
        stmt = (
            select(SimulationRun.simulated_at, RosterSlot.roster_id, func.sum(SimulationTeamResult.projected_wins))
            .join(SimulationRun, SimulationRun.id == SimulationTeamResult.run_id)
            .join(RosterSlot, RosterSlot.team_id == SimulationTeamResult.team_id)
            .join(Roster, Roster.id == RosterSlot.roster_id)
            .where(SimulationRun.season == season, Roster.pool_id == pool_id, Roster.season == season)
            .group_by(SimulationRun.simulated_at, RosterSlot.roster_id)
            .order_by(SimulationRun.simulated_at)
        )
        return [tuple(row) for row in (await self.session.execute(stmt)).all()]

    async def save_run(
        self,
        run: SimulationRun,
        team_results: List[SimulationTeamResult],
        roster_results: List[SimulationRosterResult],
    ) -> None:
        """Save a run and all its results in one transaction."""
        self.session.add(run)
        await self.session.flush()
        for result in [*team_results, *roster_results]:
            result.run_id = run.id
        self.session.add_all([*team_results, *roster_results])
        await self.session.commit()


def get_simulation_results_repository(
    db: AsyncSession = Depends(get_db_session),
) -> SimulationResultsRepository:
    return SimulationResultsRepository(db)
