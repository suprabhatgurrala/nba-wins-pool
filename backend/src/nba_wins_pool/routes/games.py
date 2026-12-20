from fastapi import APIRouter, Depends, HTTPException, Path, status

from nba_wins_pool.services.nba_boxscore_service import (
    BoxScore,
    NbaBoxScoreService,
    get_nba_boxscore_service,
)

router = APIRouter(tags=["games"])


@router.get("/games/{game_id}/boxscore", response_model=BoxScore)
async def get_game_boxscore(
    game_id: str = Path(pattern=r"^\d{10}$", description="NBA game id, e.g. 0022600396"),
    service: NbaBoxScoreService = Depends(get_nba_boxscore_service),
) -> BoxScore:
    """A game's box score from the NBA live-data feed. 404 before tip-off, when the NBA has none yet."""
    boxscore = await service.get_boxscore(game_id)
    if not boxscore:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No box score yet")
    return boxscore
